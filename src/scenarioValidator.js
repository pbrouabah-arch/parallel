
const ALLOWED_FIELDS = [
    'summary',
    'status',
    'priority',
    'dueDate',
];

const VALID_STATUS_CATEGORIES = [
    'new',
    'indeterminate',
    'done',
];

function fail(message) {
    throw new Error(message);
}

function normalize(value) {
    return typeof value === 'string'
        ? value.trim().toLowerCase()
        : '';
}

function validateScenario(scenario, name, projectData, issueMap) {
    if (
        !scenario ||
        typeof scenario.title !== 'string' ||
        !scenario.title.trim() ||
        typeof scenario.description !== 'string' ||
        !scenario.description.trim() ||
        !Array.isArray(scenario.changes)
    ) {
        fail(`Invalid Universe ${name} scenario.`);
    }

    if (scenario.title.trim().length > 150) {
        fail(`Universe ${name} title is too long.`);
    }

    if (scenario.changes.length > 10) {
        fail(`Universe ${name} contains too many changes.`);
    }

    const configuration = projectData.configuration || {};

    const statuses = Array.isArray(configuration.statuses)
        ? configuration.statuses
        : [];

    const priorities = Array.isArray(configuration.priorities)
        ? configuration.priorities
        : [];

    const validatedChanges = [];

    for (const change of scenario.changes) {
        if (
            !change ||
            change.targetType !== 'issue' ||
            typeof change.issueKey !== 'string' ||
            !ALLOWED_FIELDS.includes(change.field) ||
            typeof change.value !== 'string' ||
            !change.value.trim()
        ) {
            fail(`Unsupported change in Universe ${name}.`);
        }

        const issue = issueMap.get(change.issueKey);

        if (!issue) {
            fail(`Unknown issue ${change.issueKey}.`);
        }

        const value = change.value.trim();

        if (change.field === 'status') {
            const matchingStatus = statuses.find(
                status =>
                    normalize(status.name) === normalize(value) &&
                    VALID_STATUS_CATEGORIES.includes(
                        normalize(status.statusCategory)
                    )
            );

            if (!matchingStatus) {
                fail(
                    `Status "${value}" does not exist in Jira project configuration or has an invalid status category.`
                );
            }
        }

        if (change.field === 'priority') {
            const existingPriority = priorities.some(
                priority =>
                    normalize(priority.name) === normalize(value)
            );

            if (!existingPriority) {
                fail(
                    `Priority "${value}" does not exist in this project.`
                );
            }
        }

        if (change.field === 'summary') {
            if (value.length > 255) {
                fail('Issue summary cannot exceed 255 characters.');
            }
        }

        if (change.field === 'dueDate') {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                fail('Due date must use YYYY-MM-DD format.');
            }

            const parsedDate = new Date(`${value}T00:00:00Z`);

            if (
                Number.isNaN(parsedDate.getTime()) ||
                parsedDate.toISOString().slice(0, 10) !== value
            ) {
                fail('Invalid due date.');
            }
        }

        validatedChanges.push({
            targetType: 'issue',
            issueKey: change.issueKey,
            field: change.field,
            value,
        });
    }

    return {
        title: scenario.title.trim(),
        description: scenario.description.trim(),
        changes: validatedChanges,
    };
}

export function validateScenarioPlan(plan, projectData) {
    if (
    !plan ||
    typeof plan !== 'object' ||
    !projectData ||
    !Array.isArray(projectData.issues) ||
    !projectData.configuration ||
    !Array.isArray(projectData.configuration.statuses) ||
    !Array.isArray(projectData.configuration.priorities)
    ) {
    fail('Invalid scenario plan or incomplete Jira project data.');
    }

    const issueMap = new Map(
        projectData.issues.map(issue => [issue.key, issue])
    );

    const scenarioA = validateScenario(
        plan.scenarios?.A,
        'A',
        projectData,
        issueMap
    );

    const scenarioB = validateScenario(
        plan.scenarios?.B,
        'B',
        projectData,
        issueMap
    );

    return {
        ...plan,
        scenarios: {
            A: scenarioA,
            B: scenarioB,
        },
    };
}
