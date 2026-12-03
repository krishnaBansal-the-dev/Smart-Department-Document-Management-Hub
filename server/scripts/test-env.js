// Isolated test configuration: never load developer credentials or real databases.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/test';
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.PORT = '3000';
process.env.HOST = '127.0.0.1';
process.env.APP_ORIGIN = 'http://localhost:5173';
process.env.UPLOAD_DIR = './data/test-uploads';
process.env.TESSDATA_PATH = './assets';
process.env.EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';
process.env.EMBEDDING_CACHE_DIR = './assets/models';
process.env.CLOUD_OCR_ENABLED = 'false';
delete process.env.VISION_API_KEY;
