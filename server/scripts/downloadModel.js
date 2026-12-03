process.env.ALLOW_MODEL_DOWNLOAD = 'true';
const { embed } = await import('../src/pipeline/embed.js');
await embed('Department archive model preparation');
console.log('Local semantic model ready.');
