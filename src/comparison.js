
/**
 * PARALLEL - Scenario Comparison Engine
 *
 * Compares the original Jira baseline with
 * Universe A and Universe B.
 *
 * This module is read-only.
 */

import { calculateProjectMetrics } from './impactAnalysis.js';

function calculateDifference(baselineValue, scenarioValue) {
    return scenarioValue - baselineValue;
}

function compareMetric(baseline, universeA, universeB, metric) {
    return {
        baseline: baseline[metric],
        universeA: universeA[metric],
        universeB: universeB[metric],

        differenceA: calculateDifference(
            baseline[metric],
            universeA[metric]
        ),

        differenceB: calculateDifference(
            baseline[metric],
            universeB[metric]
        ),
    };
}

function compareDistribution(baseline, universeA, universeB, key) {
    const allKeys = new Set([
        ...Object.keys(baseline[key]),
        ...Object.keys(universeA[key]),
        ...Object.keys(universeB[key]),
    ]);

    const result = {};

    for (const item of allKeys) {
        const baseValue = baseline[key][item] || 0;
        const aValue = universeA[key][item] || 0;
        const bValue = universeB[key][item] || 0;

        result[item] = {
            baseline: baseValue,
            universeA: aValue,
            universeB: bValue,
            differenceA: aValue - baseValue,
            differenceB: bValue - baseValue,
        };
    }

    return result;
}

/**
 * Compare all three project states.
 */
export function compareUniverses(
    baselineData,
    universeAData,
    universeBData
) {
    const baseline = calculateProjectMetrics(baselineData);
    const universeA = calculateProjectMetrics(universeAData);
    const universeB = calculateProjectMetrics(universeBData);

    const metrics = [
        'totalIssues',
        'completedIssues',
        'inProgressIssues',
        'notStartedIssues',
        'unknownStatusIssues',
        'unassignedIssues',
        'completionRate',
    ];

    const comparison = {};

    for (const metric of metrics) {
        comparison[metric] = compareMetric(
            baseline,
            universeA,
            universeB,
            metric
        );
    }

    return {
        projectKey: baseline.projectKey,

        baseline,
        universeA,
        universeB,

        differences: comparison,

        priorityComparison: compareDistribution(
            baseline,
            universeA,
            universeB,
            'priorityDistribution'
        ),

        workloadComparison: compareDistribution(
            baseline,
            universeA,
            universeB,
            'workloadDistribution'
        ),
    };
}
