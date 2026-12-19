import { compareUniverses } from "./src/comparison.js";

const baseline = {
    projectKey: "PAR",
    issues: [
        { key: "PAR-1", status: "To Do", statusCategory: "new", assignee: null, priority: "High" },
        { key: "PAR-2", status: "In Progress", statusCategory: "indeterminate", assignee: "Alice", priority: "Medium" }
    ]
};

const universeA = {
    projectKey: "PAR",
    issues: [
        { key: "PAR-1", status: "Done", statusCategory: "done", assignee: null, priority: "High" },
        { key: "PAR-2", status: "In Progress", statusCategory: "indeterminate", assignee: "Alice", priority: "Medium" }
    ]
};

const universeB = {
    projectKey: "PAR",
    issues: [
        { key: "PAR-1", status: "In Progress", statusCategory: "indeterminate", assignee: null, priority: "High" },
        { key: "PAR-2", status: "Done", statusCategory: "done", assignee: "Alice", priority: "Medium" }
    ]
};

const result = compareUniverses(baseline, universeA, universeB);

console.log(JSON.stringify(result.differences, null, 2));