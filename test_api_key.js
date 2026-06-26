import dotenv from 'dotenv';
dotenv.config();

async function test() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    console.error('ERROR: GEMINI_API_KEY está vacía o no configurada en el archivo .env.');
    return;
  }
  
  console.log('Probando clave de API cargada:', apiKey.substring(0, 6) + '...');
  
  if (!apiKey.startsWith('AIzaSy')) {
    console.warn('ADVERTENCIA: Las claves de API de Google AI Studio suelen comenzar con "AIzaSy".');
    console.warn('Tu clave actual comienza con:', apiKey.substring(0, 3));
  }
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`;
  try {
    console.log('Enviando petición de prueba a gemini-2.5-flash-image...');
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Generate a highly detailed, professional food photography shot of a fresh red apple on a rustic wooden table, photorealistic, gourmet style.'
              }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE']
        }
      })
    });
    
    if (response.ok) {
      console.log('--------------------------------------------------');
      console.log(' ¡CONEXIÓN EXITOSA!');
      console.log(' Tu API Key está activa y funciona perfectamente para la generación de imágenes gratuita.');
      console.log('--------------------------------------------------');
      const data = await response.json();
      
      // Buscar la parte que contiene la imagen en la respuesta multimodal
      let imagePart = null;
      if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) {
        imagePart = data.candidates[0].content.parts.find(part => part.inlineData);
      }
      
      if (imagePart && imagePart.inlineData && imagePart.inlineData.data) {
        console.log('Imagen de prueba generada con éxito (inlineData recibido).');
        console.log('MimeType:', imagePart.inlineData.mimeType);
        console.log('Tamaño de los datos base64:', imagePart.inlineData.data.length);
      } else {
        console.log('Respuesta recibida (sin imagen directa):', JSON.stringify(data, null, 2));
      }
    } else {
      console.error('--------------------------------------------------');
      console.error(' ERROR AL LLAMAR A LA API DE GOOGLE:');
      console.error(' Código de estado:', response.status);
      const errorText = await response.text();
      console.error(' Detalle del error:', errorText);
      console.error('--------------------------------------------------');
    }
  } catch (err) {
    console.error('Error de red:', err.message);
  }
}

test();
