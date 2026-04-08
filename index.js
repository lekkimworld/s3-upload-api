require('dotenv').config();
const express = require('express');
const multer = require('multer');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const app = express();
const port = process.env.PORT || 3000;

console.log('--- Environment Check ---');
console.log('Region in memory:', process.env.AWS_USE_REGION);
console.log('Bucket in memory:', process.env.AWS_S3_BUCKET);
console.log('-------------------------');

// 1. Bearer Token Middleware
const authenticate = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    
    // Check if header exists and starts with 'Bearer '
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];

    // Compare with the secret token in your .env
    if (token !== process.env.API_BEARER_TOKEN) {
        return res.status(403).json({ error: 'Invalid or expired token.' });
    }

    next(); // Valid token, proceed to the route
};

// 2. Configure AWS S3 Client
const s3Client = new S3Client({
    region: process.env.AWS_USE_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

// 3. Configure Multer (Memory Storage)
const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 } // Optional: 50MB limit
});

// 4. Secured Upload Route
// Notice 'authenticate' is added before the upload logic
app.post('/upload', authenticate, upload.single('file'), async (req, res) => {
    const file = req.file;

    if (!file) {
        return res.status(400).send('No file uploaded.');
    }

    const params = {
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: `${file.originalname}`,
        Body: file.buffer,
        ContentType: file.mimetype,
    };

    try {
        const command = new PutObjectCommand(params);
        await s3Client.send(command);
        
        res.status(200).json({
            message: 'File uploaded successfully!',
            url: `https://${params.Bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${params.Key}`
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Error uploading file to S3.');
    }
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});