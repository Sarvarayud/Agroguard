FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y python3 python3-pip python3-venv && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY ai ./ai
RUN pip3 install --no-cache-dir --break-system-packages scikit-learn pandas numpy joblib opencv-python-headless

COPY web/frontend ./web/frontend
RUN cd web/frontend && npm ci && npm run build

COPY backend ./backend
RUN cd backend && npm ci --omit=dev

ENV PORT=4000
ENV PYTHON_BIN=python3
EXPOSE 4000

CMD ["node", "backend/src/server.js"]
