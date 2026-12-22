const { getDb, nowIso } = require('./index');
const { hashPassword } = require('../backend/src/middleware/auth');
const config = require('../backend/src/config');

const DEPARTMENTS = [
  {
    code: 'SAN',
    name: 'Sanitation',
    category: 'Garbage Collection',
    description: 'Solid waste collection, street sweeping, bin clearance, and dead animal disposal.',
    sla_hours: 24,
    contact_email: 'sanitation@civic.gov',
    color: '#0f766e',
  },
  {
    code: 'ELE',
    name: 'Electrical Maintenance',
    category: 'Streetlight Issue',
    description: 'Streetlight repairs, dark zone restoration, electrical poles, and live wire hazards.',
    sla_hours: 24,
    contact_email: 'electrical@civic.gov',
    color: '#b45309',
  },
  {
    code: 'DRN',
    name: 'Drainage',
    category: 'Drainage Blockage',
    description: 'Stormwater drain desilting, sewer overflow remediation, and manhole cover replacement.',
    sla_hours: 18,
    contact_email: 'drainage@civic.gov',
    color: '#1d4ed8',
  },
  {
    code: 'WTR',
    name: 'Water Supply',
    category: 'Water Supply',
    description: 'Drinking water outages, pipeline leakage repairs, contamination checks, and pressure issues.',
    sla_hours: 12,
    contact_email: 'water@civic.gov',
    color: '#0369a1',
  },
  {
    code: 'RDS',
    name: 'Roads',
    category: 'Road Damage',
    description: 'Pothole patching, pavement repair, speed breakers, footpath safety, and road cave-ins.',
    sla_hours: 48,
    contact_email: 'roads@civic.gov',
    color: '#475569',
  },
  {
    code: 'ADM',
    name: 'Municipal Administration',
    category: 'General Civic Issue',
    description: 'Parks, public toilets, fallen trees, encroachments, signage, and uncategorized civic requests.',
    sla_hours: 72,
    contact_email: 'admin@civic.gov',
    color: '#6d28d9',
  },
];

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

async function seedDatabase() {
  const db = getDb();
  const ts = nowIso();

  // Seed departments idempotently
  for (const d of DEPARTMENTS) {
    const existing = await db.get('SELECT id FROM departments WHERE code = ?', [d.code]);
    if (!existing) {
      await db.run(
        `INSERT INTO departments (code, name, category, description, sla_hours, contact_email, color, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [d.code, d.name, d.category, d.description, d.sla_hours, d.contact_email, d.color, ts]
      );
    }
  }

  const deptRows = await db.all('SELECT * FROM departments');
  const deptByCode = Object.fromEntries(deptRows.map((d) => [d.code, d]));

  if (config.SEED_DEMO_USERS) {
    const userCount = await db.get('SELECT COUNT(*) AS cnt FROM users');
    if (Number(userCount.cnt) === 0) {
      const seedUsers = [
        ['Aarav Sharma', 'aarav@citizen.local', '+91 98765 43210', hashPassword('citizen123'), 'citizen', null],
        ['Priya Nair', 'priya@citizen.local', '+91 98765 43211', hashPassword('citizen123'), 'citizen', null],
        ['Civic Administrator', 'admin@civic.gov', '+91 1800 112 001', hashPassword('admin123'), 'admin', deptByCode.ADM.id],
        ['Ramesh Verma', 'sanitation@civic.gov', '+91 1800 112 002', hashPassword('staff123'), 'staff', deptByCode.SAN.id],
        ['Kavitha Rao', 'electrical@civic.gov', '+91 1800 112 003', hashPassword('staff123'), 'staff', deptByCode.ELE.id],
        ['Suresh Patel', 'drainage@civic.gov', '+91 1800 112 004', hashPassword('staff123'), 'staff', deptByCode.DRN.id],
        ['Meena Iyer', 'water@civic.gov', '+91 1800 112 005', hashPassword('staff123'), 'staff', deptByCode.WTR.id],
        ['Vikram Reddy', 'roads@civic.gov', '+91 1800 112 006', hashPassword('staff123'), 'staff', deptByCode.RDS.id],
      ];
      for (const u of seedUsers) {
        const result = await db.run(
          `INSERT INTO users (name, email, phone, password_hash, role, department_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [...u, ts]
        );
        if (u[4] === 'staff') {
          await db.run(
            `INSERT INTO staff (user_id, staff_name, department_id, created_at)
             VALUES (?, ?, ?, ?)`,
            [result.insertId, u[0], u[5], ts]
          );
        }
      }
    }
  }

  if (!config.SEED_DEMO_USERS || !config.SEED_DEMO_COMPLAINTS) return;

  // Seed complaints only if table is empty
  const complaintCount = await db.get('SELECT COUNT(*) AS cnt FROM complaints');
  if (Number(complaintCount.cnt) > 0) return;

  const aarav = await db.get('SELECT * FROM users WHERE email = ?', ['aarav@citizen.local']);
  const priya = await db.get('SELECT * FROM users WHERE email = ?', ['priya@citizen.local']);
  const ramesh = await db.get('SELECT * FROM users WHERE email = ?', ['sanitation@civic.gov']);
  const kavitha = await db.get('SELECT * FROM users WHERE email = ?', ['electrical@civic.gov']);
  const suresh = await db.get('SELECT * FROM users WHERE email = ?', ['drainage@civic.gov']);
  const meena = await db.get('SELECT * FROM users WHERE email = ?', ['water@civic.gov']);
  const vikram = await db.get('SELECT * FROM users WHERE email = ?', ['roads@civic.gov']);

  const sampleComplaints = [
    {
      code: 'CIVIC1021',
      citizen: priya,
      title: 'Deep pothole near Gandhi Circle crossing',
      description: 'A deep pothole on the main road near Gandhi Circle is causing two-wheelers to skid and risking traffic accidents every evening.',
      category: 'Road Damage',
      deptCode: 'RDS',
      priority: 'High',
      status: 'Resolved',
      address: 'Gandhi Circle Main Road, Ward 7',
      lat: 17.4412,
      lng: 78.3915,
      source: 'map',
      confidence: 95,
      reason: 'Deep pothole creates a high risk of road accidents. Located on a high-traffic main road.',
      keywords: ['deep pothole', 'main road', 'traffic accident', 'pothole', 'road'],
      resolution_note: 'Cold-mix asphalt patching completed and traffic cones cleared. Roadway inspected for smooth clearance.',
      confirmed: 1,
      feedback: 'Thank you, the road patch is smooth now.',
      createdAt: hoursAgo(96),
      updatedAt: hoursAgo(28),
      resolvedAt: hoursAgo(30),
      staff: vikram,
      timeline: [
        { offset: 96, actor: 'Priya Nair', role: 'citizen', status: 'Submitted', note: 'Complaint registered with map coordinates and AI routed to Roads.' },
        { offset: 88, actor: 'Civic AI Router', role: 'system', status: 'Assigned', note: 'Assigned to Roads department with High priority.' },
        { offset: 60, actor: 'Vikram Reddy', role: 'staff', status: 'In Progress', note: 'Maintenance crew deployed with asphalt patch kit and safety barricades.' },
        { offset: 30, actor: 'Vikram Reddy', role: 'staff', status: 'Resolved', note: 'Cold-mix asphalt patching completed and road reopened to traffic.' },
        { offset: 28, actor: 'Priya Nair', role: 'citizen', status: 'Resolved', note: 'Citizen confirmed resolution: "Thank you, the road patch is smooth now."' },
      ],
    },
    {
      code: 'CIVIC1022',
      citizen: aarav,
      title: 'Pipeline burst interrupting water supply',
      description: 'No drinking water supply since morning due to a pipe burst near Lakeview Apartments. Clean water is flooding the lane.',
      category: 'Water Supply',
      deptCode: 'WTR',
      priority: 'High',
      status: 'In Progress',
      address: 'Lakeview Apartments, 4th Cross, Ward 12',
      lat: 17.4478,
      lng: 78.3842,
      source: 'gps',
      confidence: 96,
      reason: 'Active pipe burst causes water loss and flooding.',
      keywords: ['water supply', 'pipe burst', 'drinking water', 'no water', 'pipe'],
      resolution_note: null,
      confirmed: null,
      feedback: null,
      createdAt: hoursAgo(22),
      updatedAt: hoursAgo(5),
      resolvedAt: null,
      staff: meena,
      timeline: [
        { offset: 22, actor: 'Aarav Sharma', role: 'citizen', status: 'Submitted', note: 'Submitted with GPS location. AI detected High urgency water main issue.' },
        { offset: 20, actor: 'Civic AI Router', role: 'system', status: 'Assigned', note: 'Assigned to Water Supply department (SLA: 12 hours).' },
        { offset: 5, actor: 'Meena Iyer', role: 'staff', status: 'In Progress', note: 'Main valve isolated; repair crew is replacing the fractured 4-inch coupling.' },
      ],
    },
    {
      code: 'CIVIC1023',
      citizen: priya,
      title: 'Open manhole and sewage overflow near school',
      description: 'Open manhole and sewage overflow outside the Government High School gate. Foul water is collecting where children walk.',
      category: 'Drainage Blockage',
      deptCode: 'DRN',
      priority: 'High',
      status: 'Assigned',
      address: 'Government High School Gate, Station Road, Ward 3',
      lat: 17.4348,
      lng: 78.4011,
      source: 'map',
      confidence: 97,
      reason: 'Open manhole poses an immediate fall hazard. Sewage overflow creates an urgent sanitation and health risk.',
      keywords: ['open manhole', 'sewage overflow', 'manhole', 'sewage', 'school'],
      resolution_note: null,
      confirmed: null,
      feedback: null,
      createdAt: hoursAgo(11),
      updatedAt: hoursAgo(9),
      resolvedAt: null,
      staff: suresh,
      timeline: [
        { offset: 11, actor: 'Priya Nair', role: 'citizen', status: 'Submitted', note: 'Complaint filed and flagged High priority due to school proximity.' },
        { offset: 9, actor: 'Suresh Patel', role: 'staff', status: 'Assigned', note: 'Safety barrier ordered immediately; jetting truck scheduled for this afternoon.' },
      ],
    },
    {
      code: 'CIVIC1024',
      citizen: aarav,
      title: 'Streetlight not working near the bus stand',
      description: 'Streetlight is not working near the bus stand exit lane and the pedestrian stretch is pitch dark after 7 PM.',
      category: 'Streetlight Issue',
      deptCode: 'ELE',
      priority: 'Medium',
      status: 'Resolved',
      address: 'Central Bus Stand Exit Lane, Ward 5',
      lat: 17.4384,
      lng: 78.3958,
      source: 'address',
      confidence: 94,
      reason: 'Complete darkness reduces pedestrian and traffic safety. High-footfall public location (bus stand).',
      keywords: ['streetlight', 'not working', 'pitch dark', 'bus stand'],
      resolution_note: 'Replaced faulty LED driver and timer relay on pole #BS-14. Verified illumination during evening check.',
      confirmed: null,
      feedback: null,
      createdAt: hoursAgo(42),
      updatedAt: hoursAgo(4),
      resolvedAt: hoursAgo(4),
      staff: kavitha,
      timeline: [
        { offset: 42, actor: 'Aarav Sharma', role: 'citizen', status: 'Submitted', note: 'AI categorized as Streetlight Issue and routed to Electrical Maintenance.' },
        { offset: 36, actor: 'Kavitha Rao', role: 'staff', status: 'Assigned', note: 'Inspection ticket assigned to Ward 5 electrical crew.' },
        { offset: 14, actor: 'Kavitha Rao', role: 'staff', status: 'In Progress', note: 'Faulty LED driver identified on pole #BS-14; replacement unit dispatched.' },
        { offset: 4, actor: 'Kavitha Rao', role: 'staff', status: 'Resolved', note: 'Replaced faulty LED driver and timer relay on pole #BS-14. Awaiting citizen confirmation.' },
      ],
    },
    {
      code: 'CIVIC1025',
      citizen: aarav,
      title: 'Garbage has not been collected near the bus stand',
      description: 'Garbage has not been collected near the bus stand for three days. Waste bins are overflowing with foul smell affecting commuters.',
      category: 'Garbage Collection',
      deptCode: 'SAN',
      priority: 'Medium',
      status: 'In Progress',
      address: 'Central Bus Stand, East Gate, Ward 5',
      lat: 17.4391,
      lng: 78.3972,
      source: 'gps',
      confidence: 95,
      reason: 'Ongoing for several days. High-footfall public location (bus stand).',
      keywords: ['garbage has not been collected', 'garbage', 'overflowing bin', 'foul'],
      resolution_note: null,
      confirmed: null,
      feedback: null,
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(2),
      resolvedAt: null,
      staff: ramesh,
      timeline: [
        { offset: 18, actor: 'Aarav Sharma', role: 'citizen', status: 'Submitted', note: 'Complaint logged via portal. AI suggested Garbage Collection -> Sanitation.' },
        { offset: 15, actor: 'Civic AI Router', role: 'system', status: 'Assigned', note: 'Routed to Sanitation department with Medium priority.' },
        { offset: 2, actor: 'Ramesh Verma', role: 'staff', status: 'In Progress', note: 'Compactor van dispatched to East Gate for clearing and disinfecting bin bay.' },
      ],
    },
    {
      code: 'CIVIC1026',
      citizen: priya,
      title: 'Faded park bench needs repainting',
      description: 'A small wooden park bench near the jogging track has faded paint and minor splintering. Request routine maintenance.',
      category: 'General Civic Issue',
      deptCode: 'ADM',
      priority: 'Low',
      status: 'Submitted',
      address: 'Nehru Community Park, North Gate, Ward 9',
      lat: 17.4452,
      lng: 78.4046,
      source: 'map',
      confidence: 88,
      reason: 'Routine/minor civic issue with no immediate safety hazard detected.',
      keywords: ['park bench', 'park', 'bench', 'minor'],
      resolution_note: null,
      confirmed: null,
      feedback: null,
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(6),
      resolvedAt: null,
      staff: null,
      timeline: [
        { offset: 6, actor: 'Priya Nair', role: 'citizen', status: 'Submitted', note: 'Registered and queued for Municipal Administration review.' },
      ],
    },
  ];

  for (const item of sampleComplaints) {
    const dept = deptByCode[item.deptCode];
    const insertRes = await db.run(
      `INSERT INTO complaints (
        complaint_code, citizen_id, title, description, category, department_id,
        priority, status, location_address, latitude, longitude, location_source,
        photo_url, ai_category, ai_department, ai_priority, ai_confidence,
        ai_reason, ai_keywords, ai_engine, resolution_note, citizen_confirmed,
        citizen_feedback, created_at, updated_at, resolved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.code,
        item.citizen.id,
        item.title,
        item.description,
        item.category,
        dept.id,
        item.priority,
        item.status,
        item.address,
        item.lat,
        item.lng,
        item.source,
        null,
        item.category,
        dept.name,
        item.priority,
        item.confidence,
        item.reason,
        JSON.stringify(item.keywords),
        'python-tfidf-nb',
        item.resolution_note,
        item.confirmed,
        item.feedback,
        item.createdAt,
        item.updatedAt,
        item.resolvedAt,
      ]
    );

    const complaintId = insertRes.insertId;
    for (const step of item.timeline) {
      await db.run(
        `INSERT INTO complaint_updates (complaint_id, actor_id, actor_name, actor_role, status, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [complaintId, null, step.actor, step.role, step.status, step.note, hoursAgo(step.offset)]
      );
    }

    // Create sample notifications for citizens
    if (item.code === 'CIVIC1024') {
      await db.run(
        `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.citizen.id,
          complaintId,
          item.code,
          'CIVIC1024 marked Resolved — please confirm',
          'Electrical Maintenance replaced the faulty LED driver on pole #BS-14. Confirm resolution or let us know if the issue remains.',
          'resolved',
          0,
          hoursAgo(4),
        ]
      );
    } else if (item.code === 'CIVIC1025') {
      await db.run(
        `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.citizen.id,
          complaintId,
          item.code,
          'CIVIC1025 is now In Progress',
          'Sanitation dispatched a compactor van to Central Bus Stand, East Gate.',
          'status',
          0,
          hoursAgo(2),
        ]
      );
    } else if (item.code === 'CIVIC1022') {
      await db.run(
        `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.citizen.id,
          complaintId,
          item.code,
          'CIVIC1022 is now In Progress',
          'Water Supply isolated the main valve and began pipe coupling replacement.',
          'status',
          1,
          hoursAgo(5),
        ]
      );
    }
  }
}

module.exports = { seedDatabase };
