FROM docker.io/library/python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HF_HOME=/models
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends gcc g++ git && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
# Instalar primero la variante CPU de PyTorch. `accelerate` depende de torch;
# si requirements.txt se instala primero, pip puede elegir el wheel CUDA de PyPI
# y descargar decenas de GB de bibliotecas NVIDIA que esta VM local no utiliza.
RUN python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY app.py .
EXPOSE 8095
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8095", "--workers", "1"]
