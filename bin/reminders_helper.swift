import EventKit
import Foundation

// Native EventKit access to Reminders.app's data, as an alternative to the
// AppleScript/JXA scripting bridge (lib/reminders.js's `whose()`-based
// queries), which proved unreliable at a realistic data volume — confirmed
// by direct testing to hang/time out unpredictably even after relaunching
// both Reminders.app and its `remindd` sync daemon. EventKit talks to the
// same underlying CoreData-backed store Reminders.app itself uses, through
// a real indexed API (fetchReminders against a calendar-scoped predicate),
// not a generic per-property scripting scan — the hope is this sidesteps
// that unreliability rather than just working around it again.

let store = EKEventStore()

func requestAccess() -> Bool {
    let sema = DispatchSemaphore(value: 0)
    var granted = false
    store.requestAccess(to: .reminder) { ok, _ in granted = ok; sema.signal() }
    sema.wait()
    return granted
}

func jsonString(_ s: String?) -> String {
    guard let s = s else { return "null" }
    let data = try! JSONSerialization.data(withJSONObject: [s])
    let encoded = String(data: data, encoding: .utf8)!
    // withJSONObject wraps as an array ["..."] — strip the brackets back off.
    return String(encoded.dropFirst().dropLast())
}

func isoString(_ d: Date?) -> String {
    guard let d = d else { return "null" }
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return "\"\(f.string(from: d))\""
}

func calendar(named name: String) -> EKCalendar? {
    store.calendars(for: .reminder).first { $0.title == name }
}

func fetchReminders(in cal: EKCalendar) -> [EKReminder] {
    let sema = DispatchSemaphore(value: 0)
    var result: [EKReminder] = []
    let predicate = store.predicateForReminders(in: [cal])
    store.fetchReminders(matching: predicate) { reminders in
        result = reminders ?? []
        sema.signal()
    }
    sema.wait()
    return result
}

func listCommand(_ listNames: [String]) {
    var out: [String] = []
    var missing: [String] = []
    for name in listNames {
        guard let cal = calendar(named: name) else {
            // Don't silently drop a configured list (e.g. one that was
            // renamed in Reminders.app): report it on stderr as a
            // machine-readable warning line; stdout stays the plain JSON array.
            missing.append(name)
            FileHandle.standardError.write("warning: list not found: \(name)\n".data(using: .utf8)!)
            continue
        }
        let reminders = fetchReminders(in: cal)
        for r in reminders where !r.isCompleted {
            var due: Date? = nil
            var allDay = false
            if let comps = r.dueDateComponents {
                allDay = comps.hour == nil
                due = Calendar.current.date(from: comps)
            }
            let obj = """
            {"recordName": \(jsonString(r.calendarItemIdentifier)), "title": \(jsonString(r.title ?? "")), "listName": \(jsonString(name)), "due": \(isoString(due)), "allDay": \(allDay)}
            """
            out.append(obj)
        }
    }
    print("[" + out.joined(separator: ",") + "]")
    // Every configured list missing is an error, not an empty to-do list.
    if !listNames.isEmpty && missing.count == listNames.count {
        FileHandle.standardError.write("no configured reminders list found (missing: \(missing.joined(separator: ", ")))\n".data(using: .utf8)!)
        exit(2)
    }
}

func createCommand(_ listName: String, _ title: String) {
    guard let cal = calendar(named: listName) else {
        FileHandle.standardError.write("list not found: \(listName)\n".data(using: .utf8)!)
        exit(1)
    }
    let r = EKReminder(eventStore: store)
    r.title = title
    r.calendar = cal
    do {
        try store.save(r, commit: true)
        print("{\"recordName\": \(jsonString(r.calendarItemIdentifier))}")
    } catch {
        FileHandle.standardError.write("save failed: \(error)\n".data(using: .utf8)!)
        exit(1)
    }
}

func findReminder(_ recordName: String) -> EKReminder? {
    store.calendarItem(withIdentifier: recordName) as? EKReminder
}

func updateCommand(_ recordName: String, title: String?, completed: Bool?) {
    guard let r = findReminder(recordName) else {
        FileHandle.standardError.write("reminder not found: \(recordName)\n".data(using: .utf8)!)
        exit(1)
    }
    if let title = title { r.title = title }
    if let completed = completed { r.isCompleted = completed }
    do {
        try store.save(r, commit: true)
        print("{\"ok\": true}")
    } catch {
        FileHandle.standardError.write("save failed: \(error)\n".data(using: .utf8)!)
        exit(1)
    }
}

func deleteCommand(_ recordName: String) {
    guard let r = findReminder(recordName) else {
        FileHandle.standardError.write("reminder not found: \(recordName)\n".data(using: .utf8)!)
        exit(1)
    }
    do {
        try store.remove(r, commit: true)
        print("{\"ok\": true}")
    } catch {
        FileHandle.standardError.write("remove failed: \(error)\n".data(using: .utf8)!)
        exit(1)
    }
}

guard requestAccess() else {
    FileHandle.standardError.write("Reminders access not granted\n".data(using: .utf8)!)
    exit(1)
}

let args = CommandLine.arguments
guard args.count >= 2 else {
    FileHandle.standardError.write("usage: reminders_helper <list|create|update|delete> ...\n".data(using: .utf8)!)
    exit(1)
}

switch args[1] {
case "list":
    listCommand(Array(args.dropFirst(2)))
case "create":
    // create <listName> <title>
    createCommand(args[2], args[3])
case "update":
    // update <recordName> [title] [completed:true|false]
    let recordName = args[2]
    var title: String? = nil
    var completed: Bool? = nil
    var i = 3
    while i < args.count {
        if args[i] == "--title" { title = args[i + 1]; i += 2 }
        else if args[i] == "--completed" { completed = (args[i + 1] == "true"); i += 2 }
        else { i += 1 }
    }
    updateCommand(recordName, title: title, completed: completed)
case "delete":
    deleteCommand(args[2])
default:
    FileHandle.standardError.write("unknown command: \(args[1])\n".data(using: .utf8)!)
    exit(1)
}
