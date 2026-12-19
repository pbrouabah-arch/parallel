
/**
 * PARALLEL - Advanced Impact & Risk Analysis Engine
 *
 * Calculates measurable project metrics and explainable risks.
 * Never modifies Jira or the original project data.
 */

const STATUS_CATEGORIES = {
    COMPLETED: 'done',
    IN_PROGRESS: 'indeterminate',
    NOT_STARTED: 'new',
};

function normalizeText(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function classifyIssue(issue) {
    const category = normalizeText(issue.statusCategory).toLowerCase();

    if (category === STATUS_CATEGORIES.COMPLETED) return 'completed';
    if (category === STATUS_CATEGORIES.IN_PROGRESS) return 'inProgress';
    if (category === STATUS_CATEGORIES.NOT_STARTED) return 'notStarted';

    const status = normalizeText(issue.status).toLowerCase();

    if (['done', 'closed', 'resolved', 'finished', 'completed'].includes(status)) {
        return 'completed';
    }

    if (['in progress', 'in review', 'under review'].includes(status)) {
        return 'inProgress';
    }

    if (['to do', 'open', 'backlog', 'new'].includes(status)) {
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
        distribution[value] = (distribution[value] || 0) + 1;
    }

    return distribution;
}

function isHighPriority(priority) {
    return ['highest', 'high', 'critical', 'blocker']
        .includes(normalizeText(priority).toLowerCase());
}

function isIncomplete(issue) {
    return classifyIssue(issue) !== 'completed';
}

function calculateDeadlineRisk(issues, now = new Date()) {
    let overdueIssues = 0;
    let upcomingIssues = 0;
    let missingDueDates = 0;

    const upcomingWindow = 7 * 24 * 60 * 60 * 1000;

    for (const issue of issues) {
        if (!isIncomplete(issue)) continue;

        const dueDate = normalizeText(issue.dueDate);

        if (!dueDate) {
            missingDueDates++;
            continue;
        }

        const due = new Date(dueDate);

        if (Number.isNaN(due.getTime())) continue;

        const remainingTime = due.getTime() - now.getTime();

        if (remainingTime < 0) {
            overdueIssues++;
        } else if (remainingTime <= upcomingWindow) {
            upcomingIssues++;
        }
    }

    return {
        overdueIssues,
        upcomingIssues,
        missingDueDates,
    };
}

function calculatePriorityRisk(issues) {
    const highPriorityIncompleteIssues = issues.filter(issue =>
        isIncomplete(issue) && isHighPriority(issue.priority)
    ).length;

    return { highPriorityIncompleteIssues };
}

function calculateWorkloadRisk(issues) {
    const workload = calculateDistribution(
        issues.filter(issue => normalizeText(issue.assignee)),
        issue => normalizeText(issue.assignee)
    );

    const assignedIssues = Object.values(workload);
    const totalAssigned = assignedIssues.reduce((sum, count) => sum + count, 0);

    const maxAssigned = assignedIssues.length
        ? Math.max(...assignedIssues)
        : 0;

    const concentrationRate = totalAssigned === 0
        ? 0
        : Number((maxAssigned / totalAssigned * 100).toFixed(2));

    return {
        assignedMembers: assignedIssues.length,
        maxIssuesPerMember: maxAssigned,
        workloadConcentrationRate: concentrationRate,
    };
}

function determineRiskLevel(count, totalIssues) {
    if (count === 0 || totalIssues === 0) return 'Low';

    const rate = count / totalIssues;

    if (rate >= 0.5) return 'High';
    if (rate >= 0.2) return 'Medium';

    return 'Low';
}

function calculateRiskAssessment(metrics) {
    const total = metrics.totalIssues;

    const categories = {
        deadline: metrics.deadlineRisk.overdueIssues,
        priority: metrics.priorityRisk.highPriorityIncompleteIssues,
        unassigned: metrics.unassignedIssues,
        unknownStatus: metrics.unknownStatusIssues,
    };

    const risks = {};

    for (const [name, count] of Object.entries(categories)) {
        risks[name] = {
            count,
            level: determineRiskLevel(count, total),
        };
    }

    const highRiskCount = Object.values(risks)
        .filter(risk => risk.level === 'High').length;

    const mediumRiskCount = Object.values(risks)
        .filter(risk => risk.level === 'Medium').length;

    const overallLevel = highRiskCount > 0
        ? 'High'
        : mediumRiskCount > 0
            ? 'Medium'
            : 'Low';

    return {
        overallLevel,
        highRiskCount,
        mediumRiskCount,
        categories: risks,
    };
}

/**
 * Calculate measurable metrics and risk indicators.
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
        if (!issue || typeof issue !== 'object' || Array.isArray(issue)) {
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

        if (!normalizeText(issue.assignee)) {
            metrics.unassignedIssues++;
        }
    }

    metrics.priorityDistribution = calculateDistribution(
        issues,
        issue => normalizePriority(issue.priority)
    );

    metrics.workloadDistribution = calculateDistribution(
        issues.filter(issue => normalizeText(issue.assignee)),
        issue => normalizeText(issue.assignee)
    );

    metrics.completionRate = issues.length === 0
        ? 0
        : Number((metrics.completedIssues / issues.length * 100).toFixed(2));

    metrics.deadlineRisk = calculateDeadlineRisk(issues);
    metrics.priorityRisk = calculatePriorityRisk(issues);
    metrics.workloadRisk = calculateWorkloadRisk(issues);
    metrics.riskAssessment = calculateRiskAssessment(metrics);

    return {
        projectKey: projectData.projectKey ?? null,
        ...metrics,
    };
}
