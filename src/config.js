// Tutor IA: Gemini (capa gratuita de Google) a través de server/tutor-proxy.js (la clave vive en el servidor, nunca aquí).
// Para volver a Ollama local: baseUrl 'http://localhost:11434/v1' y model 'qwen3.5:9b'.
// (Ollama expone una API compatible con OpenAI.)
// Opción local práctica: qwen3.5:9b (pesos Apache-2.0). qwen3.5:27b ofrece más capacidad
// a costa de mayores requisitos de memoria. Nunca guardes una clave de servidor en el cliente.
export const config={tutor:{baseUrl:'http://127.0.0.1:8787/api/tutor',model:'gemini-4-hydrogen',apiKey:''},
  // API de BiblioCode (cuentas, perfiles, ligas, clanes, amigos). Vacío = mismo origen que la página (recomendado: el servidor web
  // reenvía /api al servidor Node). Si el API está en otro dominio, pon aquí su URL y añade la página a ALLOWED_ORIGINS.
  api:{baseUrl:''},
  // Traducción automática: la hace el servidor con una API gratuita (Gemini / Google Translate / MyMemory) y una caché compartida.
  translation:{baseUrl:'/api/translation'}};
