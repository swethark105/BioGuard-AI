// The assistant's tools. They can only READ data: there is no tool that
// approves, changes or deletes anything, so even a tricked AI cannot change data.

const SAMPLE_ID = /^SYN-\d{3}$/;

export const TOOLS = {
  listSamples: {
    description: 'List samples with their QC status. status can be PASS, REVIEW or ALL.',
    parameters: { status: { type: 'string', enum: ['PASS', 'REVIEW', 'ALL'] } },
    run: ({ status = 'ALL' }, lab) => {
      if (!['PASS', 'REVIEW', 'ALL'].includes(status)) throw Error(`invalid status "${status}"`);
      return lab.samples()
        .filter(s => status === 'ALL' || s.qcStatus === status)
        .map(s => ({ sampleId: s.sampleId, signalQuality: s.signalQuality, qcStatus: s.qcStatus }));
    }
  },
  getSample: {
    description: 'Get one sample, including the note a scientist wrote about it.',
    parameters: { sampleId: { type: 'string', description: 'For example SYN-001' } },
    run: ({ sampleId }, lab) => {
      checkSampleId(sampleId);
      const sample = lab.samples().find(s => s.sampleId === sampleId);
      return sample ? { ...sample, note: lab.notes[sampleId] || '' } : { notFound: sampleId };
    }
  },
  getAuditLog: {
    description: 'Get the audit history of one sample.',
    parameters: { sampleId: { type: 'string', description: 'For example SYN-001' } },
    run: ({ sampleId }, lab) => {
      checkSampleId(sampleId);
      return lab.audit.filter(event => event.sampleId === sampleId);
    }
  }
};

function checkSampleId(sampleId) {
  if (typeof sampleId !== 'string' || !SAMPLE_ID.test(sampleId)) throw Error(`invalid sample ID "${String(sampleId).slice(0, 40)}"`);
}

// Runs a tool the AI asked for. Unknown tools and bad inputs are refused, never run.
export function runTool({ name, args }, lab) {
  if (!Object.hasOwn(TOOLS, name)) return { ok: false, reason: `unknown tool "${name}"` };
  try {
    return { ok: true, data: TOOLS[name].run(args || {}, lab) };
  } catch (e) {
    return { ok: false, reason: e.message };
  }
}

// The tool list in the shape the AI model expects.
export const TOOL_SPECS = Object.entries(TOOLS).map(([name, tool]) => ({
  type: 'function',
  function: { name, description: tool.description, parameters: { type: 'object', properties: tool.parameters } }
}));