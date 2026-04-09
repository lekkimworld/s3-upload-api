# S3 Upload API
Simple API in node.js Express to ingest a file and upload it to an S3 bucket. The file is streamed into S3 in chunks (defaults to 5MB but can be overridden with an environment variable called `CHUNK_SIZE`).

## Configuration
Configured using environment variables as below:
* `AWS_ACCESS_KEY_ID`
* `AWS_SECRET_ACCESS_KEY`
* `AWS_USE_REGION`
* `AWS_S3_BUCKET`
* `API_BEARER_TOKEN`

## Authentication
Authentication is through the configured bearer token and using a standard `Authorization` header i.e. `Authorization: Bearer foo`.

## Installing and running
Install dependencies with `npm install` and run with `npm run start` or simply push to Heroku.
