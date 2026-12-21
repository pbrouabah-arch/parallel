
import test from 'node:test';
import assert from 'node:assert/strict';
import { compareUniverses } from '../src/comparison.js';
import { normalizeJiraIssues } from '../src/normalizer.js';
import { createButterflyMoment } from '../src/butterflyMoment.js';
import { createUniverses } from '../src/universe.js';
import {
    applySimulation,
    runSimulation,
} from '../src/simulation.js';

// ------------------------------------
// Shared test data
// ------------------------------------

const jiraIssues = [
    {
        id: '10001',
        key: 'PAR-1',
        fields: {
            summary: 'Build authentication',
            status: {
                name: 'To Do',
                statusCategory: { key: 'new' },
            },
            assignee: {
                displayName: 'Developer One',
                accountId: 'account-001',
            },
            issuetype: { name: 'Task' },
            priority: { name: 'High' },
            created: '2026-12-01T10:00:00.000Z',
            updated: '2026-12-02T10:00:00.000Z',
            duedate: '2026-12-20',
        },
    },
    {
        id: '10002',
        key: 'PAR-2',
        fields: {
            summary: 'Design dashboard',
            status: { name: 'In Progress' },
            assignee: null,
            issuetype: { name: 'Story' },
            priority: null,
            created: null,
            updated: null,
            duedate: null,
        },
    },
];

const validMoment = {
    title: 'Should we expand our development team?',
    description: 'Explore two possible team configurations.',
    reason: 'The project workload may increase.',
    scenarios: {
        A: {
            title: 'Keep the current team',
            description: 'Continue with the existing team.',
            changes: [
                {
                    targetType: 'project',
                    field: 'teamSize',
                    value: 4,
                },
                {
                    targetType: 'issue',
                    issueKey: 'PAR-1',
                    field: 'status',
                    value: 'In Progress',
                },
            ],
        },
        B: {
            title: 'Expand the team',
            description: 'Add two developers.',
            changes: [
                {
                    targetType: 'project',
                    field: 'teamSize',
                    value: 6,
                },
                {
                    targetType: 'issue',
                    issueKey: 'PAR-1',
                    field: 'status',
                    value: 'Done',
                },
            ],
        },
    },
};

function createTestSetup() {
    const issues = normalizeJiraIssues(jiraIssues);

   
const projectData = {
    projectKey: 'PAR',
    issues,
    configuration: {
        statuses: [
            {
                id: '1',
                name: 'To Do',
                statusCategory: 'new',
            },
            {
                id: '2',
                name: 'In Progress',
                statusCategory: 'indeterminate',
            },
            {
                id: '3',
                name: 'Done',
                statusCategory: 'done',
            },
        ],
        priorities: [
            {
                id: '1',
                name: 'Highest',
            },
            {
                id: '2',
                name: 'High',
            },
            {
                id: '3',
                name: 'Medium',
            },
            {
                id: '4',
                name: 'Low',
            },
            {
                id: '5',
                name: 'Lowest',
            },
        ],
    },
};


    const moment = createButterflyMoment(validMoment);

    const universes = createUniverses(
        projectData,
        moment
    );

    return {
        issues,
        projectData,
        moment,
        universes,
    };
}

// ------------------------------------
// 1. Normalizer tests
// ------------------------------------

test('Normalizer converts Jira issues correctly', () => {
    const issues = normalizeJiraIssues(jiraIssues);

    assert.equal(issues.length, 2);
    assert.equal(issues[0].key, 'PAR-1');
    assert.equal(issues[0].projectKey, 'PAR');
    assert.equal(issues[0].status, 'To Do');
    assert.equal(issues[0].statusCategory, 'new');
    assert.equal(issues[0].assignee, 'Developer One');
    assert.equal(issues[0].assigneeAccountId, 'account-001');

    assert.equal(issues[1].assignee, null);
    assert.equal(issues[1].priority, null);
});

test('Normalizer rejects invalid issue collections', () => {
    assert.throws(
        () => normalizeJiraIssues('not an array'),
        /expected an array/
    );
});

test('Normalizer rejects invalid individual issues', () => {
    assert.throws(
        () => normalizeJiraIssues([{ key: 'PAR-1' }]),
        /Invalid Jira issue/
    );
});

// ------------------------------------
// 2. Butterfly Moment tests
// ------------------------------------

test('Butterfly Moment is created correctly', () => {
    const moment = createButterflyMoment(validMoment);

    assert.ok(moment.id);
    assert.equal(moment.title, validMoment.title);
    assert.equal(moment.reason, validMoment.reason);
    assert.equal(moment.scenarios.A.title, 'Keep the current team');
    assert.equal(moment.scenarios.B.title, 'Expand the team');
});

test('Butterfly Moment rejects missing title', () => {
    assert.throws(
        () => createButterflyMoment({
            ...validMoment,
            title: '',
        }),
        /Moment title is required/
    );
});

test('Butterfly Moment rejects missing description', () => {
    assert.throws(
        () => createButterflyMoment({
            ...validMoment,
            description: '',
        }),
        /Decision description is required/
    );
});

test('Butterfly Moment rejects missing reason', () => {
    assert.throws(
        () => createButterflyMoment({
            ...validMoment,
            reason: '',
        }),
        /Decision reason is required/
    );
});

test('Butterfly Moment rejects invalid scenarios', () => {
    assert.throws(
        () => createButterflyMoment({
            ...validMoment,
            scenarios: {
                A: { title: 'Scenario A', changes: [] },
                B: null,
            },
        }),
        /Invalid Universe B/
    );
});

// ------------------------------------
// 3. Universe Engine tests
// ------------------------------------

test('Universe A and B are created independently', () => {
    const { universes } = createTestSetup();

    assert.equal(universes.universeA.id, 'A');
    assert.equal(universes.universeB.id, 'B');

    assert.notStrictEqual(
        universes.universeA.data,
        universes.universeB.data
    );

    assert.notStrictEqual(
        universes.baseline,
        universes.universeA.data
    );

    assert.notStrictEqual(
        universes.baseline,
        universes.universeB.data
    );
});

test('Invalid project snapshots are rejected', () => {
    assert.throws(
        () => createUniverses({
            projectKey: 'PAR',
            issues: 'invalid',
        }),
        /Invalid project snapshot/
    );

    assert.throws(
        () => createUniverses({
            projectKey: 'invalid key',
            issues: [],
        }),
        /Invalid project key/
    );
});

// ------------------------------------
// 4. Simulation Engine tests
// ------------------------------------

test('Simulation changes only the returned universe copy', () => {
    const { universes } = createTestSetup();

    const updated = applySimulation(
        universes.universeB,
        {
            targetType: 'issue',
            issueKey: 'PAR-1',
            field: 'status',
            value: 'Done',
        }
    );

    assert.equal(
        updated.data.issues[0].status,
        'Done'
    );

    assert.equal(
        universes.universeB.data.issues[0].status,
        'To Do'
    );
});

test('Simulation updates status and statusCategory correctly', () => {
    const { universes, projectData } = createTestSetup();

    const updated = applySimulation(
        universes.universeB,
        {
            targetType: 'issue',
            issueKey: 'PAR-1',
            field: 'status',
            value: 'Done',
        }
    );

    // Updated issue
    assert.equal(
        updated.data.issues[0].status,
        'Done'
    );

    assert.equal(
        updated.data.issues[0].statusCategory,
        'done'
    );

    // Original universe remains unchanged
    assert.equal(
        universes.universeB.data.issues[0].status,
        'To Do'
    );

    assert.equal(
        universes.universeB.data.issues[0].statusCategory,
        'new'
    );

    // Original baseline remains unchanged
    assert.equal(
        projectData.issues[0].status,
        'To Do'
    );

    assert.equal(
        projectData.issues[0].statusCategory,
        'new'
    );
});


test('Simulation can add hypothetical project variables', () => {
    const { universes } = createTestSetup();

    const updated = applySimulation(
        universes.universeB,
        {
            targetType: 'project',
            field: 'teamSize',
            value: 6,
        }
    );

    assert.equal(
        updated.data.projectVariables.teamSize,
        6
    );

    assert.equal(
        universes.universeB.data.projectVariables,
        undefined
    );
});

test('Simulation rejects unsupported issue fields', () => {
    const { universes } = createTestSetup();

    assert.throws(
        () => applySimulation(
            universes.universeB,
            {
                targetType: 'issue',
                issueKey: 'PAR-1',
                field: 'invalidField',
                value: 'test',
            }
        ),
        /Unsupported issue field/
    );
});

test('Simulation rejects unknown issues', () => {
    const { universes } = createTestSetup();

    assert.throws(
        () => applySimulation(
            universes.universeB,
            {
                targetType: 'issue',
                issueKey: 'PAR-999',
                field: 'status',
                value: 'Done',
            }
        ),
        /Issue not found/
    );
});

test('Simulation rejects invalid change targets', () => {
    const { universes } = createTestSetup();

    assert.throws(
        () => applySimulation(
            universes.universeB,
            {
                targetType: 'unknown',
                field: 'status',
                value: 'Done',
            }
        ),
        /Unsupported change target/
    );
});

// ------------------------------------
// 5. Full PARALLEL workflow test
// ------------------------------------

test('Complete workflow keeps baseline unchanged and separates both futures', () => {
    const {
        projectData,
        moment,
        universes,
    } = createTestSetup();

    const resultA = runSimulation(
        universes.universeA,
        moment.scenarios.A.changes
    );

    const resultB = runSimulation(
        universes.universeB,
        moment.scenarios.B.changes
    );

    // Universe A results
    assert.equal(
        resultA.universe.data.projectVariables.teamSize,
        4
    );

    assert.equal(
        resultA.universe.data.issues[0].status,
        'In Progress'
    );

    // Universe B results
    assert.equal(
        resultB.universe.data.projectVariables.teamSize,
        6
    );

    assert.equal(
        resultB.universe.data.issues[0].status,
        'Done'
    );

    // Original baseline remains unchanged
    assert.equal(
        projectData.issues[0].status,
        'To Do'
    );

    assert.equal(
        projectData.issues[0].key,
        'PAR-1'
    );

    assert.equal(
        projectData.projectVariables,
        undefined
    );

    // The original universes also remain unchanged
    assert.equal(
        universes.universeA.data.issues[0].status,
        'To Do'
    );

    assert.equal(
        universes.universeB.data.issues[0].status,
        'To Do'
    );

    // Both simulations report their applied changes
    assert.equal(resultA.appliedChanges, 2);
    assert.equal(resultB.appliedChanges, 2);
});

test('Comparison reflects simulated status changes correctly', () => {
    const {
        projectData,
        moment,
        universes,
    } = createTestSetup();

    const resultA = runSimulation(
        universes.universeA,
        moment.scenarios.A.changes
    );

    const resultB = runSimulation(
        universes.universeB,
        moment.scenarios.B.changes
    );

    const comparison = compareUniverses(
        projectData,
        resultA.universe.data,
        resultB.universe.data
    );

    // Baseline
    assert.equal(
        comparison.baseline.completedIssues,
        0
    );

    // Universe A: PAR-1 becomes In Progress
    assert.equal(
        comparison.universeA.inProgressIssues,
        2
    );

    assert.equal(
        comparison.universeA.completionRate,
        0
    );

    // Universe B: PAR-1 becomes Done
    assert.equal(
        comparison.universeB.completedIssues,
        1
    );

    assert.equal(
        comparison.universeB.completionRate,
        50
    );

    // Comparison differences
    assert.equal(
        comparison.differences.completedIssues.differenceB,
        1
    );

    assert.equal(
        comparison.differences.completionRate.differenceB,
        50
    );

    // Baseline remains unchanged
    assert.equal(
        projectData.issues[0].status,
        'To Do'
    );
});

