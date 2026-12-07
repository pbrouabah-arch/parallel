
/**
 * PARALLEL - Projection Engine
 *
 * Calculates historical team throughput
 * using completed Jira issue transitions.
 *
 * Historical window: 28 days (4 weeks).
 * This module is read-only.
 */

export const HISTORICAL_WINDOW_DAYS = 28;
export const HISTORICAL_WINDOW_WEEKS = 4;

/**
 * Validate a date and convert it to milliseconds.
 */
function parseDate(value) {
    const timestamp = Date.parse(value);

    return Number.isFinite(timestamp)
        ? timestamp
        : null;
}

/**
 * Calculate historical throughput.
 *
 * Expected input:
 * [
 *   {
 *     issueKey: "PAR-1",
 *     completedAt: "2026-12-01T10:00:00.000Z"
 *   }
 * ]
 */
export function calculateHistoricalThroughput(
    completionEvents,
    referenceDate = new Date()
) {
    if (!Array.isArray(completionEvents)) {
        throw new Error(
            'Completion events must be an array.'
        );
    }

    const referenceTime = parseDate(referenceDate);

    if (referenceTime === null) {
        throw new Error('Invalid reference date.');
    }

    const windowStart =
        referenceTime -
        HISTORICAL_WINDOW_DAYS * 24 * 60 * 60 * 1000;

    const completedIssues = new Set();

    for (const event of completionEvents) {
        if (
            !event ||
            typeof event.issueKey !== 'string' ||
            !event.issueKey.trim()
        ) {
            continue;
        }

        const completedAt = parseDate(event.completedAt);

        if (completedAt === null) {
            continue;
        }

        if (
            completedAt >= windowStart &&
            completedAt <= referenceTime
        ) {
            completedIssues.add(event.issueKey.trim());
        }
    }

    const completedCount = completedIssues.size;

    return {
        source: 'jira_history',
        historicalWindowDays: HISTORICAL_WINDOW_DAYS,
        historicalWindowWeeks: HISTORICAL_WINDOW_WEEKS,
        completedIssues: completedCount,
        weeklyThroughput:
            Number(
                (completedCount / HISTORICAL_WINDOW_WEEKS)
                    .toFixed(2)
            ),
        windowStart: new Date(windowStart).toISOString(),
        windowEnd: new Date(referenceTime).toISOString(),
    };
}

/**
 * Calculate throughput from a manual input.
 *
 * The user provides the number of completed
 * issues and the period in weeks.
 */
export function calculateManualThroughput(
    completedIssues,
    periodWeeks = 4
) {
    if (
        !Number.isInteger(completedIssues) ||
        completedIssues < 0
    ) {
        throw new Error(
            'Completed issues must be a non-negative integer.'
        );
    }

    if (
        !Number.isFinite(periodWeeks) ||
        periodWeeks <= 0
    ) {
        throw new Error(
            'Period weeks must be greater than zero.'
        );
    }

    return {
        source: 'manual',
        historicalWindowWeeks: periodWeeks,
        completedIssues,
        weeklyThroughput: Number(
            (completedIssues / periodWeeks).toFixed(2)
        ),
    };
}

/**
 * Estimate the time required to complete
 * the remaining project issues.
 *
 * This is a mathematical estimate,
 * not a guaranteed delivery date.
 */
export function estimateCompletionDuration(
    remainingTasks,
    weeklyThroughput
) {
    if (
        !Number.isInteger(remainingTasks) ||
        remainingTasks < 0
    ) {
        throw new Error(
            'Remaining tasks must be a non-negative integer.'
        );
    }

    if (
        !Number.isFinite(weeklyThroughput) ||
        weeklyThroughput < 0
    ) {
        throw new Error(
            'Weekly throughput must be a non-negative number.'
        );
    }

    if (remainingTasks === 0) {
        return {
            remainingTasks: 0,
            weeklyThroughput,
            estimatedWeeks: 0,
            status: 'already_complete',
        };
    }

    if (weeklyThroughput === 0) {
        return {
            remainingTasks,
            weeklyThroughput: 0,
            estimatedWeeks: null,
            status: 'insufficient_throughput',
        };
    }

    const estimatedWeeks = Number(
        (remainingTasks / weeklyThroughput).toFixed(2)
    );

    return {
        remainingTasks,
        weeklyThroughput,
        estimatedWeeks,
        status: 'estimated',
    };
}

/**
 * Count completed and remaining issues
 * in a project snapshot.
 *
 * Unknown statuses are conservatively counted
 * as remaining, and reported separately.
 */

function classifyProjectionStatus(issue) {
    const category = (
        typeof issue.statusCategory === 'string'
            ? issue.statusCategory.trim().toLowerCase()
            : ''
    );

    if (category === 'done') {
        return 'completed';
    }

    if (['new', 'indeterminate'].includes(category)) {
        return 'remaining';
    }

    const status = (
        typeof issue.status === 'string'
            ? issue.status.trim().toLowerCase()
            : ''
    );

    if (
        ['done', 'closed', 'resolved', 'finished', 'completed']
            .includes(status)
    ) {
        return 'completed';
    }

    if (
        ['to do', 'open', 'backlog', 'new',
         'in progress', 'in review', 'under review']
            .includes(status)
    ) {
        return 'remaining';
    }

    return 'unknown';
}

/**
 * Calculate remaining work for one project snapshot.
 */
export function calculateRemainingTasks(projectData) {
    if (
        !projectData ||
        typeof projectData !== 'object' ||
        !Array.isArray(projectData.issues)
    ) {
        throw new Error('Invalid project data.');
    }

    let completedTasks = 0;
    let unknownStatusIssues = 0;

    for (const issue of projectData.issues) {
        if (!issue || typeof issue !== 'object') {
            throw new Error('Invalid issue in project data.');
        }

        const classification = classifyProjectionStatus(issue);

        if (classification === 'completed') {
            completedTasks++;
        } else if (classification === 'unknown') {
            unknownStatusIssues++;
        }
    }

    const totalTasks = projectData.issues.length;

    return {
        projectKey: projectData.projectKey ?? null,
        totalTasks,
        completedTasks,
        remainingTasks: totalTasks - completedTasks,
        unknownStatusIssues,
        unknownStatusesIncludedAsRemaining: true,
    };
}

/**
 * Generate a complete projection for one project snapshot.
 *
 * Uses a supplied throughput source:
 * Jira historical data or manual input.
 */
export function generateProjectProjection(
    projectData,
    throughputData
) {
    if (
        !throughputData ||
        typeof throughputData !== 'object' ||
        !Number.isFinite(throughputData.weeklyThroughput) ||
        throughputData.weeklyThroughput < 0
    ) {
        throw new Error('Invalid throughput data.');
    }

    if (
        !['jira_history', 'manual'].includes(
            throughputData.source
        )
    ) {
        throw new Error('Unsupported throughput source.');
    }

    const remaining = calculateRemainingTasks(projectData);

    const duration = estimateCompletionDuration(
        remaining.remainingTasks,
        throughputData.weeklyThroughput
    );

    return {
        projectKey: remaining.projectKey,

        projection: {
            totalTasks: remaining.totalTasks,
            completedTasks: remaining.completedTasks,
            remainingTasks: remaining.remainingTasks,
            unknownStatusIssues: remaining.unknownStatusIssues,

            throughput: {
                source: throughputData.source,
                weeklyThroughput: throughputData.weeklyThroughput,
                historicalWindowWeeks:
                    throughputData.historicalWindowWeeks ?? null,
            },

            estimatedWeeks: duration.estimatedWeeks,
            status: duration.status,
        },

        assumptions: [
            'Historical throughput is assumed to remain stable.',
            'Unknown issue statuses are counted as remaining.',
            'This estimate does not account for future changes in team capacity.',
            'This estimate is not a guaranteed delivery date.',
        ],
    };
}

/**
 * PARALLEL - Hybrid Throughput Selector
 *
 * Uses Jira history when at least 4 unique issues
 * were completed during the historical window.
 * Otherwise, falls back to manual throughput.
 */

export const MIN_HISTORICAL_COMPLETIONS = 4;

export function selectHybridThroughput(
    historicalThroughput,
    manualThroughput = null
) {
    if (
        !historicalThroughput ||
        !Number.isInteger(historicalThroughput.completedIssues) ||
        historicalThroughput.completedIssues < 0 ||
        !Number.isFinite(historicalThroughput.weeklyThroughput) ||
        historicalThroughput.weeklyThroughput < 0
    ) {
        throw new Error('Invalid historical throughput data.');
    }

    if (
        historicalThroughput.completedIssues >=
        MIN_HISTORICAL_COMPLETIONS
    ) {
        return {
            ...historicalThroughput,
            selectionReason: 'sufficient_historical_data',
        };
    }

    if (
        !manualThroughput ||
        manualThroughput.source !== 'manual' ||
        !Number.isFinite(manualThroughput.weeklyThroughput) ||
        manualThroughput.weeklyThroughput < 0
    ) {
        throw new Error(
            'Historical data is insufficient. Manual throughput is required.'
        );
    }

    return {
        ...manualThroughput,
        selectionReason: 'historical_data_below_minimum',
        historicalCompletions: historicalThroughput.completedIssues,
    };
}


