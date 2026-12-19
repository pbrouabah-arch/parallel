
/**
 * PARALLEL - Advanced Scenario Comparison Engine
 *
 * Compares baseline, Universe A and Universe B,
 * including measurable metrics, risk and resource assessments.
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

function compareRiskCategory(baseline, universeA, universeB) {
    const categories = new Set([
        ...Object.keys(baseline.categories),
        ...Object.keys(universeA.categories),
        ...Object.keys(universeB.categories),
    ]);

    const result = {};

    for (const category of categories) {
        const base = baseline.categories[category];
        const a = universeA.categories[category];
        const b = universeB.categories[category];

        result[category] = {
            baseline: base,
            universeA: a,
            universeB: b,

            differenceA: a.count - base.count,
            differenceB: b.count - base.count,

            changeA: a.count > base.count
                ? 'increased'
                : a.count < base.count
                    ? 'decreased'
                    : 'unchanged',

            changeB: b.count > base.count
                ? 'increased'
                : b.count < base.count
                    ? 'decreased'
                    : 'unchanged',
        };
    }

    return result;
}

/**
 * Compare resource distribution and workload indicators.
 */
function compareResources(baseline, universeA, universeB) {
    const metrics = [
        'assignedMembers',
        'maxIssuesPerMember',
        'workloadConcentrationRate',
    ];

    const result = {
        baseline: baseline.workloadRisk,
        universeA: universeA.workloadRisk,
        universeB: universeB.workloadRisk,
        differences: {},
    };

    for (const metric of metrics) {
        result.differences[metric] = compareMetric(
            baseline.workloadRisk,
            universeA.workloadRisk,
            universeB.workloadRisk,
            metric
        );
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

        resourceComparison: compareResources(
            baseline,
            universeA,
            universeB
        ),

        riskComparison: {
            baselineLevel: baseline.riskAssessment.overallLevel,
            universeALevel: universeA.riskAssessment.overallLevel,
            universeBLevel: universeB.riskAssessment.overallLevel,

            baseline: baseline.riskAssessment,
            universeA: universeA.riskAssessment,
            universeB: universeB.riskAssessment,

            categories: compareRiskCategory(
                baseline.riskAssessment,
                universeA.riskAssessment,
                universeB.riskAssessment
            ),
        },
    };
}
