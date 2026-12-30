/**
 * Normalized weighted scorecard.
 * Pure function: no persistence, no I/O, no data fetching.
 */
export function computeScorecard(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Scorecard input must be an object.');
  }
  if (!Array.isArray(input.dimensions) || input.dimensions.length === 0) {
    throw new Error('"dimensions" must be a non-empty array of items with name, weight and score.');
  }
  if (input.dimensions.length > 30) {
    throw new Error('"dimensions" supports at most 30 items.');
  }

  const items = [];
  let totalWeight = 0;

  input.dimensions.forEach((dimension, index) => {
    if (!dimension || typeof dimension !== 'object' || Array.isArray(dimension)) {
      throw new Error(`dimensions[${index}] must be an object.`);
    }
    if (typeof dimension.name !== 'string' || dimension.name.trim() === '') {
      throw new Error(`dimensions[${index}].name must be a non-empty string.`);
    }
    if (typeof dimension.weight !== 'number' || !Number.isFinite(dimension.weight) || dimension.weight <= 0) {
      throw new Error(`dimensions[${index}].weight must be a finite number greater than 0.`);
    }
    if (typeof dimension.score !== 'number' || !Number.isFinite(dimension.score) || dimension.score < 0 || dimension.score > 100) {
      throw new Error(`dimensions[${index}].score must be a finite number between 0 and 100.`);
    }
    if (dimension.note !== undefined && typeof dimension.note !== 'string') {
      throw new Error(`dimensions[${index}].note must be a string.`);
    }

    totalWeight += dimension.weight;
    const item = {
      name: dimension.name.trim(),
      weight: dimension.weight,
      score: dimension.score,
    };
    if (dimension.note !== undefined && dimension.note.trim() !== '') item.note = dimension.note.trim();
    items.push(item);
  });

  if (!(totalWeight > 0)) {
    throw new Error('The sum of dimension weights must be greater than 0.');
  }

  const dimensions = items.map((item) => {
    const normalizedWeight = item.weight / totalWeight;
    return {
      ...item,
      normalizedWeight,
      weightedScore: item.score * normalizedWeight,
    };
  });

  const totalScore = dimensions.reduce((sum, item) => sum + item.weightedScore, 0);
  let rating;
  if (totalScore >= 80) rating = 'Strong';
  else if (totalScore >= 65) rating = 'Good';
  else if (totalScore >= 50) rating = 'Fair';
  else rating = 'Weak';

  const sortedByScore = [...dimensions].sort((a, b) => b.score - a.score);
  const strongest = sortedByScore[0];
  const weakest = sortedByScore[sortedByScore.length - 1];

  const warnings = [];
  const maxScore = Math.max(...dimensions.map((item) => item.score));
  const minScore = Math.min(...dimensions.map((item) => item.score));
  if (dimensions.length === 1) {
    warnings.push('仅提供了一个维度；最强项与最弱项相同。');
  } else if (maxScore === minScore) {
    warnings.push('所有维度得分相同；最强/最弱项按列表顺序标记，不具比较意义。');
  }

  return {
    totalScore,
    rating,
    dimensions,
    strongest: { name: strongest.name, score: strongest.score },
    weakest: { name: weakest.name, score: weakest.score },
    warnings,
    notes: [
      '权重已归一化为合计 1；得分刻度为 0–100。',
      '评级区间：Strong ≥ 80，Good ≥ 65，Fair ≥ 50，Weak < 50。',
      '评分卡是基于所给权重与得分的决策辅助，不是预测。',
    ],
  };
}
