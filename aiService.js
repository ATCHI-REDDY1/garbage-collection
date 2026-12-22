const { spawn } = require('child_process');
const config = require('../config');

const JS_FALLBACK_RULES = [
  {
    category: 'Garbage Collection',
    department: 'Sanitation',
    department_code: 'SAN',
    basePriority: 'Medium',
    terms: ['garbage', 'trash', 'waste', 'rubbish', 'litter', 'dump', 'dustbin', 'bin', 'sanitation', 'sweeper', 'uncollected', 'smell', 'filth'],
  },
  {
    category: 'Streetlight Issue',
    department: 'Electrical Maintenance',
    department_code: 'ELE',
    basePriority: 'Medium',
    terms: ['streetlight', 'light', 'lamp', 'bulb', 'pole', 'electric', 'wire', 'spark', 'dark', 'flickering', 'power', 'transformer'],
  },
  {
    category: 'Drainage Blockage',
    department: 'Drainage',
    department_code: 'DRN',
    basePriority: 'Medium',
    terms: ['drain', 'drainage', 'sewer', 'sewage', 'gutter', 'manhole', 'clogged', 'blocked', 'overflow', 'stagnant', 'flooding', 'waterlogging'],
  },
  {
    category: 'Water Supply',
    department: 'Water Supply',
    department_code: 'WTR',
    basePriority: 'Medium',
    terms: ['water', 'tap', 'pipe', 'pipeline', 'supply', 'leak', 'burst', 'dry', 'pressure', 'contaminated', 'muddy', 'drinking', 'shortage'],
  },
  {
    category: 'Road Damage',
    department: 'Roads',
    department_code: 'RDS',
    basePriority: 'Medium',
    terms: ['road', 'pothole', 'crack', 'asphalt', 'pavement', 'footpath', 'divider', 'speedbreaker', 'damaged', 'sinkhole', 'caved'],
  },
];

function jsFallbackClassify(text) {
  const lower = String(text || '').toLowerCase();
  let best = {
    category: 'General Civic Issue',
    department: 'Municipal Administration',
    department_code: 'ADM',
    score: 0,
    matched: [],
  };

  for (const rule of JS_FALLBACK_RULES) {
    const matched = rule.terms.filter((t) => lower.includes(t));
    if (matched.length > best.score) {
      best = {
        category: rule.category,
        department: rule.department,
        department_code: rule.department_code,
        score: matched.length,
        matched,
      };
    }
  }

  const urgentWords = ['urgent', 'emergency', 'danger', 'accident', 'open manhole', 'live wire', 'sparking', 'flood', 'contaminated', 'burst', 'no water', 'hospital', 'school', 'days', 'week'];
  const urgentHits = urgentWords.filter((w) => lower.includes(w));
  const priority = urgentHits.length >= 1 ? 'High' : best.score >= 1 ? 'Medium' : 'Low';

  return {
    category: best.category,
    department: best.department,
    department_code: best.department_code,
    priority,
    confidence: best.score >= 2 ? 84 : best.score === 1 ? 68 : 50,
    priority_reason: urgentHits.length
      ? `Detected urgent terms: ${urgentHits.slice(0, 3).join(', ')}.`
      : 'Standard municipal service routing based on complaint description.',
    matched_keywords: best.matched.slice(0, 6),
    category_scores: best.score
      ? [{ category: best.category, department: best.department, score: best.score * 3, share: 100 }]
      : [],
    engine: 'node-fallback',
  };
}

function runPythonClassifier(text) {
  return new Promise((resolve, reject) => {
    const proc = spawn(config.PYTHON_BIN, [config.AI_SCRIPT], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error('Python classifier timed out'));
    }, 6000);

    proc.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        return reject(new Error(stderr || `Python exited with code ${code}`));
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch (parseErr) {
        reject(new Error(`Invalid JSON from classifier: ${parseErr.message}`));
      }
    });

    proc.stdin.write(JSON.stringify({ text: String(text || '') }));
    proc.stdin.end();
  });
}

async function classifyComplaint(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return jsFallbackClassify('');
  }
  if (process.env.VERCEL) {
    return jsFallbackClassify(cleaned);
  }

  try {
    return await runPythonClassifier(cleaned);
  } catch (err) {
    console.warn(`[ai] Python classifier unavailable (${err.message}); using Node fallback.`);
    return jsFallbackClassify(cleaned);
  }
}

module.exports = { classifyComplaint };
