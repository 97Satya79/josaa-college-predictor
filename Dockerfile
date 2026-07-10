# Use a base image that has both Node.js (v20) and Python (3.10) installed
FROM nikolaik/python-nodejs:python3.10-nodejs20

WORKDIR /app

# Copy all project files to the container
COPY . .

# Install frontend/backend Node dependencies
RUN npm install

# Build Vite frontend assets (generates the /dist folder)
RUN npm run build

# Install Python dependencies for the ML service
RUN cd ml && pip install --no-cache-dir -r requirements.txt

# Hugging Face Spaces expects the container to listen on port 7860
EXPOSE 7860

# Start both services:
# 1. Python ML service running in the background on port 8000 (localhost)
# 2. Node Express server running in the foreground on port 7860 (serving Vite static frontend + SQLite database API)
CMD python3 -m uvicorn ml.main:app --host 127.0.0.1 --port 8000 & PORT=7860 node server/index.js
