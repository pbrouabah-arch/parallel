
/**
 * PARALLEL - Simulation Engine
 *
 * Applies hypothetical changes to either universe.
 * Recalculates dependencies after simulation.
 *
 * Never modifies Jira or the original baseline.
 */

import { analyzeDependencies } from './dependencyAnalysis.js';

const ALLOWED_ISSUE_FIELDS = [
    'summary',
    'status',
    'assignee',
    'priority',
    'dueDate',
];

function cloneData(data) {
    return structuredClone(data);
}

function validateChange(change) {
    if (!change || typeof change !== 'object') {
        throw new Error('Invalid simulation change.');
    }

    if (
        change.targetType !== 'issue' &&
        change.targetType !== 'project'
    ) {
        throw new Error('Unsupported change target.');
    }

    if (
        typeof change.field !== 'string' ||
        !change.field.trim()
    ) {
        throw new Error('Change field is required.');
    }
}

/**
 * Finds the actual Jira status category from
 * another issue with the requested status.
 *
 * Does not guess categories from status names.
 */
function findStatusCategory(issues, requestedStatus) {
    const normalizedStatus = String(
        requestedStatus ?? ''
    ).trim().toLowerCase();

    if (!normalizedStatus) {
        throw new Error('A valid status is required.');
    }

    const matchingIssue = issues.find(item => {
        return (
            typeof item.status === 'string' &&
            item.status.trim().toLowerCase() === normalizedStatus &&
            ['new', 'indeterminate', 'done'].includes(
                item.statusCategory
            )
        );
    });

    if (!matchingIssue) {
        throw new Error(
            `Cannot determine Jira status category for "${requestedStatus}".`
        );
    }

    return matchingIssue.statusCategory;
}

/**
 * Apply one change to a copied universe.
 */
export function applySimulation(universe, change) {
    if (
        !universe ||
        !['A', 'B'].includes(universe.id) ||
        !universe.data ||
        !Array.isArray(universe.data.issues)
    ) {
        throw new Error('Invalid universe.');
    }

    validateChange(change);

    const updatedUniverse = cloneData(universe);

    if (change.targetType === 'issue') {
        if (!ALLOWED_ISSUE_FIELDS.includes(change.field)) {
            throw new Error('Unsupported issue field.');
        }

        if (typeof change.issueKey !== 'string') {
            throw new Error('Issue key is required.');
        }

        if (
            change.value !== null &&
            typeof change.value !== 'string'
        ) {
            throw new Error(
                'Issue value must be a string or null.'
            );
        }

        const issue = updatedUniverse.data.issues.find(
            item => item.key === change.issueKey
        );

        if (!issue) {
            throw new Error('Issue not found.');
        }

        if (change.field === 'status') {
            const statusCategory = findStatusCategory(
                updatedUniverse.data.issues,
                change.value
            );

            issue.status = change.value;
            issue.statusCategory = statusCategory;
        } else {
            issue[change.field] = change.value;
        }
    }

    if (change.targetType === 'project') {
        if (
            !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(change.field)
        ) {
            throw new Error('Invalid project variable name.');
        }

        updatedUniverse.data.projectVariables ??= {};

        updatedUniverse.data.projectVariables[change.field] =
            cloneData(change.value);
    }

    return updatedUniverse;
}

/**
 * Apply a complete scenario's changes
 * and analyze its resulting dependencies.
 */
export function runSimulation(universe, changes) {
    if (!Array.isArray(changes)) {
        throw new Error('Simulation changes must be an array.');
    }

    let result = cloneData(universe);

    for (const change of changes) {
        result = applySimulation(result, change);
    }

    const dependencyAnalysis = analyzeDependencies(
        result.data
    );

    return {
        success: true,
        universe: result,
        appliedChanges: changes.length,
        dependencyAnalysis,
    };
}
