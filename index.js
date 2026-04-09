require('dotenv').config();
const express = require('express');
const { S3Client } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const Busboy = require('busboy');

const app = express();
const port = process.env.PORT || 3000;

// 1. Validation
const required = [
    'AWS_ACCESS_KEY_ID', 
    'AWS_SECRET_ACCESS_KEY', 
    'AWS_USE_REGION', 
    'AWS_S3_BUCKET', 
    'API_BEARER_TOKEN'];
required.forEach(key => {
    if (!process.env[key]) {
        console.error(`FATAL: Missing environment variable: ${key}`);
        process.exit(1);
    }
});

// get optional chunk size
let CHUNK_SIZE = 5;
if (process.env.CHUNK_SIZE) {
    try {
        const cs = Number.parseInt(process.env.CHUNK_SIZE);
        if (!Number.isNaN(cs)) CHUNK_SIZE = cs;
    } catch (e) {
        console.log(`Unable to parse CHUNK_SIZE as an integer - using default value ${CHUNK_SIZE}`);
    }
}

// 2. Configure AWS S3 Client using AWS_USE_REGION
const s3Client = new S3Client({
    region: process.env.AWS_USE_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

// 3. Streaming Upload Route
app.post('/upload', (req, res) => {
    // --- Authorization Check ---
    const authHeader = req.headers['authorization'];
    if (!authHeader || authHeader !== `Bearer ${process.env.API_BEARER_TOKEN}`) {
        return res.status(401).json({ error: 'Unauthorized: Invalid Bearer Token' });
    }

    const bb = Busboy({ headers: req.headers });

    bb.on('file', (name, file, info) => {
        const { filename, mimeType } = info;
        console.log(`Stream connection established for: ${filename}`);

        // Managed upload handles the stream chunks (Multipart)
        const parallelUploads3 = new Upload({
            client: s3Client,
            params: {
                Bucket: process.env.AWS_S3_BUCKET,
                Key: `uploads/${Date.now()}-${filename}`,
                Body: file, // Piping the request stream directly to S3
                ContentType: mimeType,
            },
            partSize: 1024 * 1024 * CHUNK_SIZE, 
            queueSize: 4, 
        });

        parallelUploads3.done()
            .then(data => {
                console.log(`Successfully uploaded ${filename} to bucket <${process.env.AWS_S3_BUCKET}> in region <${process.env.AWS_USE_REGION}>`);
                res.status(200).json({ 
                    status: 'Success', 
                    location: data.Location 
                });
            })
            .catch(err => {
                console.error('S3 Streaming Error:', err);
                // Handle the "PermanentRedirect" error specifically if it recurs
                if (err.name === 'PermanentRedirect') {
                    res.status(500).json({ error: 'Region Mismatch', detail: `Check if ${process.env.AWS_USE_REGION} is correct for this bucket.` });
                } else {
                    res.status(500).json({ error: 'S3 Upload Failed' });
                }
            });
    });

    bb.on('error', (err) => {
        console.error('Request Parsing Error:', err);
        res.status(500).send('Error parsing multi-part data');
    });

    // Start the stream
    req.pipe(bb);
});

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    console.log(`Target Region: ${process.env.AWS_USE_REGION}`);
    console.log(`Target Bucket: ${process.env.AWS_S3_BUCKET}`);
});