import { keywords } from '../rules/categoryKeywords.js';
import { categories } from '../config/categories.js';
import { embed, cosine } from './embed.js';

const CATEGORY_EXAMPLES = {
  'research-paper': 'academic research paper abstract methodology references doi journal conference',
  patent: 'patent application inventor claims intellectual property filing number',
  'faculty-evaluation': 'faculty performance appraisal evaluation teaching feedback score',
  grant: 'research grant sanction letter funding budget principal investigator dst serb',
  circular: 'official department circular notice announcement students faculty',
  minutes: 'meeting minutes agenda attendees resolutions faculty meeting',
  budget: 'department budget purchase order invoice equipment procurement',
  accreditation: 'naac nba accreditation self study report quality assurance',
  event: 'department seminar workshop guest lecture symposium event schedule',
  internship: 'student summer internship certificate company training completion',
  scholarship: 'merit scholarship form financial aid tuition waiver student',
  project: 'b.tech final year project report thesis supervisor',
  ufm: 'unfair means ufm disciplinary committee examination misconduct notice',
  'other-student': 'general student record bonafide certificate request',
};

let exampleVectors = null;

function scoreRuleHits(lower, headerLower, words) {
  let score = 0;
  for (const w of words) {
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(headerLower)) score += 3;
    else if (re.test(lower)) score += 1;
  }
  return score;
}

export function classify(text) {
  let category = 'other-student';
  let bestScore = 0;
  const lower = text.toLowerCase();
  const headerLower = lower.slice(0, 400);
  for (const [key, words] of Object.entries(keywords)) {
    const score = scoreRuleHits(lower, headerLower, words);
    if (score > bestScore) {
      bestScore = score;
      category = key;
    }
  }
  return category;
}

export async function classifyWithEmbeddings(text) {
  const lower = text.toLowerCase();
  const headerLower = lower.slice(0, 400);
  let bestRule = null;
  let bestHits = 0;

  for (const [key, words] of Object.entries(keywords)) {
    const hits = scoreRuleHits(lower, headerLower, words);
    if (hits > bestHits) {
      bestHits = hits;
      bestRule = key;
    }
  }

  if (bestRule) {
    return {
      category: bestRule,
      confidence: Math.min(0.98, 0.72 + bestHits * 0.05),
      method: 'rules',
    };
  }

  try {
    if (!exampleVectors) {
      exampleVectors = {};
      for (const cat of categories) {
        const desc = CATEGORY_EXAMPLES[cat.id] || cat.label;
        exampleVectors[cat.id] = await embed(desc);
      }
    }
    const vec = await embed(text.slice(0, 1200));
    let bestCat = 'other-student';
    let bestScore = -1;
    for (const [catId, exVec] of Object.entries(exampleVectors)) {
      const score = cosine(vec, exVec);
      if (score > bestScore) {
        bestScore = score;
        bestCat = catId;
      }
    }
    if (bestScore >= 0.35) {
      return {
        category: bestCat,
        confidence: Number(bestScore.toFixed(2)),
        method: 'embedding',
      };
    }
    return {
      category: 'other-student',
      confidence: Number(Math.max(0, bestScore).toFixed(2)),
      method: 'needs_review',
    };
  } catch {
    return { category: 'other-student', confidence: 0.3, method: 'needs_review' };
  }
}
