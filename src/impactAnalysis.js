
/**
 * PARALLEL - Impact Analysis Engine
 *
 * Calculates measurable project metrics.
 * Uses Jira status categories when available.
 * Never modifies Jira or the original project data.
 */

const STATUS_CATEGORIES = {
    COMPLETED: 'done',
    IN_PROGRESS: 'indeterminate',
    NOT_STARTED: 'new',
};

function normalizeText(value) {
    if (typeof value !== 'string') {
        return '';
    }

    return value.trim();
}

function classifyIssue(issue) {
    const category = normalizeText(
        issue.statusCategory
    ).toLowerCase();

    if (category === STATUS_CATEGORIES.COMPLETED) {
        return 'completed';
    }

    if (category === STATUS_CATEGORIES.IN_PROGRESS) {
        return 'inProgress';
    }

    if (category === STATUS_CATEGORIES.NOT_STARTED) {
        return 'notStarted';
    }

    // Fallback for data without Jira statusCategory.
    const status = normalizeText(issue.status).toLowerCase();

    if (
        ['done', 'closed', 'resolved', 'finished', 'completed']
            .includes(status)
    ) {
        return 'completed';
    }

    if (
        ['in progress', 'in review', 'under review']
            .includes(status)
    ) {
        return 'inProgress';
    }

    if (
        ['to do', 'open', 'backlog', 'new']
            .includes(status)
    ) {
        return 'notStarted';
    }

    return 'unknown';
}

function normalizePriority(priority) {
    return normalizeText(priority) || 'Unspecified';
}

function calculateDistribution(issues, getValue) {
    const distribution = {};

    for (const issue of issues) {
        const value = getValue(issue);

        distribution[value] =
            (distribution[value] || 0) + 1;
    }

    return distribution;
}

/**
 * Calculate measurable metrics for a project snapshot.
 */
export function calculateProjectMetrics(projectData) {
    if (
        !projectData ||
        typeof projectData !== 'object' ||
        !Array.isArray(projectData.issues)
    ) {
        throw new Error('Invalid project data.');
    }

    const issues = projectData.issues;

    const metrics = {
        totalIssues: issues.length,
        completedIssues: 0,
        inProgressIssues: 0,
        notStartedIssues: 0,
        unknownStatusIssues: 0,
        unassignedIssues: 0,
    };

    for (const issue of issues) {
        if (
            !issue ||
            typeof issue !== 'object' ||
            Array.isArray(issue)
        ) {
            throw new Error('Invalid issue in project data.');
        }

        const classification = classifyIssue(issue);

        if (classification === 'completed') {
            metrics.completedIssues++;
        } else if (classification === 'inProgress') {
            metrics.inProgressIssues++;
        } else if (classification === 'notStarted') {
            metrics.notStartedIssues++;
        } else {
            metrics.unknownStatusIssues++;
        }

        const assignee = normalizeText(issue.assignee);

        if (!assignee) {
            metrics.unassignedIssues++;
        }
    }

    metrics.priorityDistribution = calculateDistribution(
        issues,
        (issue) => normalizePriority(issue.priority)
    );

    metrics.workloadDistribution = calculateDistribution(
        issues.filter((issue) => normalizeText(issue.assignee)),
        (issue) => normalizeText(issue.assignee)
    );

    metrics.completionRate = issues.length === 0
        ? 0
        : Number(
            (metrics.completedIssues / issues.length * 100)
                .toFixed(2)
        );

    return {
        projectKey: projectData.projectKey ?? null,
        ...metrics,
    };
}
