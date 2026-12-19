
import {
    calculateHistoricalThroughput,
    calculateManualThroughput,
    calculateRemainingTasks,
    estimateCompletionDuration,
    generateProjectProjection,
       selectHybridThroughput,
} from './src/projection.js';
import {
    extractCompletionEvents,
    collectCompletionEvents,
} from './src/jiraHistory.js';
// 1. Historical throughput: 8 unique issues in 4 weeks
const historical = calculateHistoricalThroughput(
    [
        { issueKey: 'PAR-1', completedAt: '2026-11-10T10:00:00Z' },
        { issueKey: 'PAR-2', completedAt: '2026-11-12T10:00:00Z' },
        { issueKey: 'PAR-3', completedAt: '2026-11-15T10:00:00Z' },
        { issueKey: 'PAR-4', completedAt: '2026-11-20T10:00:00Z' },
        { issueKey: 'PAR-5', completedAt: '2026-11-25T10:00:00Z' },
        { issueKey: 'PAR-6', completedAt: '2026-11-28T10:00:00Z' },
        { issueKey: 'PAR-7', completedAt: '2026-12-01T10:00:00Z' },
        { issueKey: 'PAR-8', completedAt: '2026-12-03T10:00:00Z' },
    ],
    '2026-12-07T10:00:00Z'
);

console.log('Historical throughput:', historical);

// 2. Manual throughput: 12 tasks in 4 weeks
const manual = calculateManualThroughput(12, 4);

console.log('Manual throughput:', manual);

// 3. Remaining tasks
const project = {
    projectKey: 'PAR',
    issues: [
        { key: 'PAR-1', status: 'Done', statusCategory: 'done' },
        { key: 'PAR-2', status: 'In Progress', statusCategory: 'indeterminate' },
        { key: 'PAR-3', status: 'To Do', statusCategory: 'new' },
        { key: 'PAR-4', status: 'Custom Status' },
    ],
};

const remaining = calculateRemainingTasks(project);

console.log('Remaining tasks:', remaining);

// 4. Duration estimate
const duration = estimateCompletionDuration(9, 2);

console.log('Duration estimate:', duration);

// 5. Complete projection
const projection = generateProjectProjection(
    project,
    historical
);

console.log('Complete projection:', projection);
// 6. Hybrid Engine selection

const hybridHistorical = selectHybridThroughput(
    historical,
    manual
);

console.log('Hybrid selection (sufficient history):', hybridHistorical);

const insufficientHistory = calculateHistoricalThroughput(
    [
        { issueKey: 'PAR-1', completedAt: '2026-12-01T10:00:00Z' },
        { issueKey: 'PAR-2', completedAt: '2026-12-03T10:00:00Z' },
    ],
    '2026-12-07T10:00:00Z'
);

const hybridManual = selectHybridThroughput(
    insufficientHistory,
    manual
);

console.log('Hybrid selection (manual fallback):', hybridManual);

// 7. Jira changelog extraction test

const sampleChangelog = [
    {
        created: '2026-12-01T10:00:00.000Z',
        items: [
            {
                field: 'status',
                from: '10001',
                to: '10003',
            },
        ],
    },
    {
        created: '2026-12-03T12:00:00.000Z',
        items: [
            {
                field: 'assignee',
                from: 'user-1',
                to: 'user-2',
            },
            {
                field: 'status',
                from: '10003',
                to: '10005',
            },
        ],
    },
];

const completionEvents = extractCompletionEvents(
    'PAR-1',
    sampleChangelog,
    ['10005']
);

console.log('Extracted completion events:', completionEvents);

const groupedEvents = collectCompletionEvents([
    {
        issueKey: 'PAR-1',
        changelog: sampleChangelog,
        doneStatusIds: ['10005'],
    },
]);

console.log('Collected completion events:', groupedEvents);

