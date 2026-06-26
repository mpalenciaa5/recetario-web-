import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Cargar variables de entorno
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/web-cocina';

// Configurar __dirname en ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Conexión a MongoDB ---
console.log('Conectando a MongoDB en:', MONGODB_URI);
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('¡Conectado exitosamente a MongoDB!');
    await seedDatabase(); // Siembra inicial de datos
    await migrateRecipeImages(); // Migración automática de imágenes antiguas
  })
  .catch((err) => {
    console.error('Error al conectar a MongoDB. Asegúrese de que el servicio de MongoDB esté activo.', err);
  });

// --- Funciones Auxiliares de Encriptación y Búsqueda Difusa ---
function generateSalt() {
  return crypto.randomBytes(16).toString('hex');
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
}

// Normalizar texto (pasar a minúsculas, quitar acentos y caracteres especiales para búsqueda flexible)
function normalizeString(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remueve acentos y diacríticos (ej: ñ -> n, á -> a)
    .replace(/[^a-z0-9\s]/g, "")     // Conserva solo letras, números y espacios
    .trim();
}

// Calcular la distancia de Levenshtein para de esta forma permitir coincidencias difusas por palabras
function levenshteinDistance(a, b) {
  const tmp = [];
  let i, j;
  for (i = 0; i <= a.length; i++) {
    tmp[i] = [i];
  }
  for (j = 0; j <= b.length; j++) {
    tmp[0][j] = j;
  }
  for (i = 1; i <= a.length; i++) {
    for (j = 1; j <= b.length; j++) {
      tmp[i][j] = Math.min(
        tmp[i - 1][j] + 1, // Deletion
        tmp[i][j - 1] + 1, // Insertion
        a[i - 1] === b[j - 1] ? tmp[i - 1][j - 1] : tmp[i - 1][j - 1] + 1 // Substitution
      );
    }
  }
  return tmp[a.length][b.length];
}

// Obtener imagen de comida por defecto basada en análisis semántico del título y descripción
function getDefaultRecipeImage(title, description) {
  const titleText = normalizeString(title);
  const combinedText = normalizeString(title + ' ' + (description || ''));

  const categories = [
    {
      // Pescados, Mariscos y Sushi
      keywords: [
        'pescado', 'marisco', 'camaron', 'salmon', 'pulpo', 'atun', 'mar', 'ceviche', 'camarones',
        'paella', 'sushi', 'langosta', 'ostion', 'calamar', 'mariscos', 'cangrejo', 'mejillones'
      ],
      image: 'https://images.unsplash.com/photo-1485921325814-a5341db7c139?auto=format&fit=crop&w=800&q=80', // Mariscos y Pescados general
      subcategories: [
        {
          keywords: ['salmon'],
          image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80' // Salmón glaseado/plato
        },
        {
          keywords: ['sushi', 'maki', 'rollos'],
          image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80' // Sushi platillo
        },
        {
          keywords: ['ceviche'],
          image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80' // Ceviche fresco
        },
        {
          keywords: ['paella'],
          image: 'https://images.unsplash.com/photo-1534080391025-096d009f99e9?auto=format&fit=crop&w=800&q=80' // Paella marinera
        }
      ]
    },
    {
      // Ensaladas, Verduras y Comida Saludable
      keywords: [
        'ensalada', 'sano', 'vegetal', 'verdura', 'aguacate', 'bowl', 'tomate', 'lechuga', 'vegano',
        'vegetariano', 'ensaladas', 'espinaca', 'brocoli', 'zanahoria', 'saludable', 'fit', 'quinoa'
      ],
      image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80', // Ensaladas / Comida saludable general
      subcategories: [
        {
          keywords: ['cesar', 'verde', 'lechuga', 'espinacas', 'fresca'],
          image: 'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?auto=format&fit=crop&w=800&q=80' // Ensalada verde fresca
        },
        {
          keywords: ['caprese', 'tomate', 'mozzarella', 'pesto'],
          image: 'https://images.unsplash.com/photo-1592417817098-8f3d6eb19675?auto=format&fit=crop&w=800&q=80' // Ensalada caprese / tomates
        }
      ]
    },
    {
      // Sopas, Caldos y Cremas
      keywords: [
        'sopa', 'caldo', 'crema', 'guisado', 'ramen', 'consome', 'cremas', 'pozole', 'menudo', 'ajiaco', 'gazpacho', 'caldos'
      ],
      image: 'https://images.unsplash.com/photo-1547592165-e1d17fed6006?auto=format&fit=crop&w=800&q=80', // Sopas y cremas general
      subcategories: [
        {
          keywords: ['ramen', 'fideos'],
          image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80' // Ramen japonés
        },
        {
          keywords: ['caldo', 'pozole', 'menudo', 'consome'],
          image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80' // Caldo casero mexicano
        }
      ]
    },
    {
      // Pastas, Pizzas y Cocina Italiana
      keywords: [
        'pasta', 'spaghetti', 'tallarines', 'macarrones', 'carbonara', 'pizza', 'lasana', 'italiana',
        'ravioles', 'fetuccini', 'gnocchi', 'lasagna', 'bolonesa', 'alfredo', 'pesto'
      ],
      image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', // Pasta italiana general
      subcategories: [
        {
          keywords: ['pizza', 'pizzas'],
          image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80' // Pizza recién horneada
        },
        {
          keywords: ['lasana', 'lasagna'],
          image: 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?auto=format&fit=crop&w=800&q=80' // Lasaña horneada
        },
        {
          keywords: ['carbonara', 'alfredo', 'queso', 'crema'],
          image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?auto=format&fit=crop&w=800&q=80' // Pasta Carbonara
        }
      ]
    },
    {
      // Arroz, Granos y Guarniciones
      keywords: [
        'arroz', 'lentejas', 'frijoles', 'quinoa', 'garbanzos', 'granos', 'risotto', 'pures', 'pure', 'guarnicion', 'legumbres', 'caraotas'
      ],
      image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80', // Arroz y granos gourmet general
      subcategories: [
        {
          keywords: ['chaufa', 'frito', 'arroz frito'],
          image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80' // Arroz frito al estilo asiático
        },
        {
          keywords: ['lentejas', 'frijoles', 'caraotas', 'legumbres'],
          image: 'https://images.unsplash.com/photo-1547058886-af77818bc9a8?auto=format&fit=crop&w=800&q=80' // Tazón de legumbres (frijoles/lentejas)
        }
      ]
    },
    {
      // Carnes, Parrilla y Aves
      keywords: [
        'carne', 'pierna', 'pollo', 'res', 'cerdo', 'asado', 'lomo', 'jamon', 'taco', 'pastor', 'bife',
        'chuleta', 'costilla', 'milanesa', 'bistec', 'albondiga', 'pavo', 'cordero', 'parrillada', 'churrasco',
        'bbq', 'barbacoa', 'guisado', 'alitas', 'pechuga'
      ],
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80', // Carnes / Parrilla general
      subcategories: [
        {
          keywords: ['pollo', 'pavo', 'pechuga', 'rostizado'],
          image: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=800&q=80' // Pollo asado crujiente
        },
        {
          keywords: ['taco', 'tacos', 'pastor'],
          image: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=800&q=80' // Tacos mexicanos variados
        },
        {
          keywords: ['hamburguesa', 'burger'],
          image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80' // Hamburguesa gourmet
        },
        {
          keywords: ['bistec', 'bife', 'asado', 'churrasco', 'corte', 'ribeye'],
          image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80' // Corte de carne a la parrilla
        },
        {
          keywords: ['alitas', 'costillas', 'bbq', 'barbacoa', 'costilla'],
          image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=800&q=80' // Costillas / alitas BBQ
        }
      ]
    },
    {
      // Comida Rápida, Antojitos y Frituras
      keywords: [
        'banderilla', 'banderillas', 'corndog', 'hotdog', 'hot dog', 'hamburguesa', 'papas fries',
        'salchicha', 'croqueta', 'nugget', 'dedos de queso', 'tequeno', 'empanada', 'fritura',
        'snack', 'aperitivo', 'aro de cebolla', 'papas', 'nachos', 'tacos', 'quesadilla', 'flauta', 'tostada',
        'enchiladas', 'chilaquiles', 'tamales', 'guacamole'
      ],
      image: 'https://images.unsplash.com/photo-1623653387945-2fd25214f8fc?auto=format&fit=crop&w=800&q=80', // Frituras y snacks crujientes general
      subcategories: [
        {
          keywords: ['papas', 'fritas'],
          image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80' // Papas fritas doradas
        },
        {
          keywords: ['nachos'],
          image: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?auto=format&fit=crop&w=800&q=80' // Nachos con queso fundido
        },
        {
          keywords: ['guacamole', 'palta'],
          image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80' // Guacamole fresco
        },
        {
          keywords: ['enchiladas', 'enchilada'],
          image: 'https://images.unsplash.com/photo-1534372951866-155526d53d22?auto=format&fit=crop&w=800&q=80' // Enchiladas
        },
        {
          keywords: ['chilaquiles', 'chilaquile'],
          image: 'https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?auto=format&fit=crop&w=800&q=80' // Chilaquiles verdes
        },
        {
          keywords: ['tamales', 'tamal'],
          image: 'https://images.unsplash.com/photo-1593504049359-74330189a345?auto=format&fit=crop&w=800&q=80' // Tamales envueltos
        },
        {
          keywords: ['banderilla', 'banderillas', 'corndog'],
          image: 'https://images.unsplash.com/photo-1623653387945-2fd25214f8fc?auto=format&fit=crop&w=800&q=80' // Banderillas
        },
        {
          keywords: ['empanada', 'empanadas'],
          image: 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=800&q=80' // Empanadas doradas crujientes recién horneadas (¡Específico!)
        }
      ]
    },
    {
      // Desayunos y Brunch
      keywords: [
        'desayuno', 'huevo', 'pan', 'tostada', 'waffle', 'cafe', 'panqueque', 'omelet', 'huevos',
        'chilaquiles', 'mermelada', 'bagel', 'croissant', 'croissants'
      ],
      image: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80', // Desayuno / Brunch general
      subcategories: [
        {
          keywords: ['huevo', 'huevos', 'omelet', 'omelette'],
          image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80' // Plato de desayuno con huevos
        },
        {
          keywords: ['panqueque', 'panqueques', 'waffle', 'waffles', 'crepa', 'crepas', 'pancakes', 'hotcakes'],
          image: 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80' // Panqueques con jarabe dulce
        },
        {
          keywords: ['croissant', 'croissants', 'bagel'],
          image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80' // Croissants dorados
        }
      ]
    },
    {
      // Tartas, Pasteles, Cheesecakes, Bizcochos y Pays
      keywords: [
        'pie de queso', 'pay de queso', 'tarta de queso', 'cheesecake', 'pastel de queso', 'tarta de limon',
        'pastel', 'tarta', 'pie', 'pay', 'bizcocho', 'flan', 'pudin', 'muffin', 'cupcake', 'brownie', 'panque',
        'panetone', 'torta', 'budin', 'rosca', 'donas', 'crepa', 'crepas', 'waffle', 'waffles', 'gelatina', 'mousse'
      ],
      image: 'https://images.unsplash.com/photo-1508737027454-e6454ef45afd?auto=format&fit=crop&w=800&q=80', // Pasteles y rebanadas general
      subcategories: [
        {
          keywords: ['cheesecake', 'pie de queso', 'pay de queso', 'tarta de queso'],
          image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80' // Cheesecake de frutos rojos
        },
        {
          keywords: ['chocolate', 'brownie', 'brownies'],
          image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80' // Tarta cremosa de chocolate
        },
        {
          keywords: ['cupcake', 'muffin', 'cupcakes', 'muffins'],
          image: 'https://images.unsplash.com/photo-1576618148400-f54bed99fcfd?auto=format&fit=crop&w=800&q=80' // Muffins o cupcakes decorados
        },
        {
          keywords: ['tarta de limon', 'pay de limon', 'pie de limon'],
          image: 'https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=800&q=80' // Tarta de limón
        },
        {
          keywords: ['flan', 'quesillo', 'pudin', 'gelatina', 'mousse'],
          image: 'https://images.unsplash.com/photo-1528975604071-b4daaf775a6a?auto=format&fit=crop&w=800&q=80' // Flan de vainilla
        }
      ]
    },
    {
      // Galletas y Repostería menor (Cookies, dulces, chocolates)
      keywords: [
        'galleta', 'cookie', 'postre', 'dulce', 'chocolate', 'merengue', 'limon', 'fresa',
        'helado', 'crema', 'azucar', 'dona', 'reposteria', 'flan de queso', 'quesillo', 'macarons',
        'paleta', 'bombom', 'trufa', 'caramelo', 'gomitas', 'churros', 'donas', 'donut'
      ],
      image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80', // Cookies / Galletas general
      subcategories: [
        {
          keywords: ['helado', 'helados', 'nieve', 'sorbete'],
          image: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=800&q=80' // Bolas de helado en tazón
        },
        {
          keywords: ['dona', 'donas', 'donut', 'churro', 'churros'],
          image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80' // Churros / donas
        },
        {
          keywords: ['galleta', 'galletas', 'cookie', 'cookies'],
          image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80' // Cookies
        }
      ]
    },
    {
      // Bebidas, Cócteles y Jugos
      keywords: [
        'bebida', 'jugo', 'coctel', 'licuado', 'smoothie', 'malteada', 'limonada', 'te', 'refresco',
        'margarita', 'mojito', 'bebidas', 'clericot', 'cafe', 'coffee', 'cerveza', 'vino', 'soda', 'matcha'
      ],
      image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80', // Cóctel y copas general
      subcategories: [
        {
          keywords: ['cafe', 'coffee', 'espresso', 'latte', 'te', 'matcha'],
          image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' // Taza de café con arte latte
        },
        {
          keywords: ['jugo', 'smoothie', 'licuado', 'limonada'],
          image: 'https://images.unsplash.com/photo-1553530979-7ee52a2670c4?auto=format&fit=crop&w=800&q=80' // Jugos o batidos de fruta frescos
        }
      ]
    }
  ];

  // Helper para buscar con coincidencia inteligente de singular y plural
  function matchesKeyword(keyword, textToSearch) {
    let pluralPattern = keyword;
    if (keyword.endsWith('n') || keyword.endsWith('l') || keyword.endsWith('r') || keyword.endsWith('d') || keyword.endsWith('z')) {
      pluralPattern = keyword + '(es)?';
    } else {
      pluralPattern = keyword + 's?';
    }
    const regex = new RegExp('\\b' + pluralPattern + '\\b', 'i');
    return regex.test(textToSearch);
  }

  // FASE 1: Evaluar exclusivamente el TÍTULO para máxima precisión del plato principal
  for (const category of categories) {
    if (category.keywords.some(keyword => matchesKeyword(keyword, titleText))) {
      if (category.subcategories) {
        for (const sub of category.subcategories) {
          if (sub.keywords.some(subKeyword => matchesKeyword(subKeyword, titleText))) {
            return sub.image;
          }
        }
      }
      return category.image;
    }
  }

  // FASE 2: Evaluar TÍTULO + DESCRIPCIÓN (Respaldo para títulos cortos o genéricos)
  for (const category of categories) {
    if (category.keywords.some(keyword => matchesKeyword(keyword, combinedText))) {
      if (category.subcategories) {
        for (const sub of category.subcategories) {
          if (sub.keywords.some(subKeyword => matchesKeyword(subKeyword, combinedText))) {
            return sub.image;
          }
        }
      }
      return category.image;
    }
  }

  // Fallback gourmet 100% neutro de ingredientes (mesa de madera con hierbas frescas, ajo y especias), completamente libre de carnes y dulces.
  return 'https://images.unsplash.com/photo-1490815248408-27b9c884a1d0?auto=format&fit=crop&w=800&q=80';
}

// --- Generación de Imágenes con Imagen 3 (Google AI Studio) ---
async function generateImagen3Image(title, description, ingredients) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    console.log('[Imagen 3] GEMINI_API_KEY no configurada en .env. Usando emparejamiento semántico de Unsplash.');
    return null;
  }

  try {
    console.log(`[Imagen 3] Generando imagen para "${title}" usando Google AI Studio...`);

    // Construir un prompt detallado combinando el título, descripción e ingredientes
    const prompt = `A professional, highly appetizing food photography shot of a dish named "${title}".
Description of the dish: "${description}".
Key ingredients shown in the dish: ${ingredients.join(', ')}.
Gourmet plating, beautiful colors, warm professional studio lighting, photorealistic, 1:1 aspect ratio, high resolution.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-fast-generate-001:predict?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        instances: [
          {
            prompt: prompt
          }
        ],
        parameters: {
          sampleCount: 1,
          aspectRatio: '1:1',
          outputMimeType: 'image/jpeg'
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error de la API (${response.status}): ${errorText}`);
    }

    const data = await response.json();

    if (!data.predictions || data.predictions.length === 0 || !data.predictions[0].bytesBase64Encoded) {
      throw new Error('La respuesta de la API no contiene datos de imagen válidos.');
    }

    const base64Image = data.predictions[0].bytesBase64Encoded;
    const buffer = Buffer.from(base64Image, 'base64');

    // Generar un nombre de archivo único para evitar colisiones
    const uniqueId = crypto.randomBytes(8).toString('hex');
    const filename = `recipe-${uniqueId}-${Date.now()}.jpg`;
    
    // Crear el directorio public/images si no existe
    const dirPath = path.join(__dirname, 'public', 'images');
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    const filePath = path.join(dirPath, filename);
    await fs.promises.writeFile(filePath, buffer);

    console.log(`[Imagen 3] Imagen generada y guardada exitosamente en: /images/${filename}`);
    return `/images/${filename}`;
  } catch (error) {
    console.error('[Imagen 3] Error al generar la imagen:', error.message);
    return null;
  }
}

// --- Esquemas y Modelos de Mongoose (NoSQL) ---

// Esquema de Usuarios
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true }, // Correo electrónico requerido y único
  passwordHash: { type: String, required: true },
  salt: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Esquema de Recetas
const recipeSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  ingredients: { type: [String], required: true }, // Array de strings para búsqueda flexible
  instructions: { type: [String], required: true }, // Array de pasos estructurados
  image: { type: String, default: 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=800&q=80' },
  difficulty: { type: String, enum: ['fácil', 'media', 'alta'], default: 'fácil' },
  category: { type: String, enum: ['desayuno', 'almuerzo', 'cena', 'postre', 'otros'], default: 'otros' }, // Clasificación de comida
  prepTime: { type: Number, default: 15 },
  cookTime: { type: Number, default: 15 },
  ratingAverage: { type: Number, default: 0 },
  username: { type: String, default: 'Anónimo' }, // Autor de la receta
  createdAt: { type: Date, default: Date.now }
});

const Recipe = mongoose.model('Recipe', recipeSchema);

// Esquema de Comentarios
const commentSchema = new mongoose.Schema({
  recipeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe', required: true },
  username: { type: String, required: true },
  comment: { type: String, required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  createdAt: { type: Date, default: Date.now }
});

const Comment = mongoose.model('Comment', commentSchema);

// --- Rutas de la API REST ---

// --- Rutas de Autenticación de Usuarios ---

// A. Registrar un nuevo usuario
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, email } = req.body;

    if (!username || !password || !email) {
      return res.status(400).json({ message: 'Nombre de usuario, contraseña y correo electrónico (Gmail) son requeridos.' });
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Validar formato de Gmail
    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
    if (!gmailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: 'El correo electrónico debe ser una dirección de Gmail válida (@gmail.com).' });
    }

    // Validar nombre de usuario (letras, números, guiones bajos, de 3 a 20 caracteres)
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    if (!usernameRegex.test(cleanUsername)) {
      return res.status(400).json({
        message: 'El nombre de usuario debe tener entre 3 y 20 caracteres y contener solo letras, números y guiones bajos.'
      });
    }

    // Validar complejidad de contraseña (mínimo 8 caracteres, al menos una mayúscula, una minúscula y un número)
    if (password.length < 8) {
      return res.status(400).json({ message: 'La contraseña debe tener al menos 8 caracteres.' });
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({
        message: 'La contraseña debe incluir al menos una letra mayúscula, una letra minúscula y un número.'
      });
    }

    // Verificar si el usuario ya existe (insensible a mayúsculas/minúsculas)
    const existingUser = await User.findOne({
      username: { $regex: new RegExp(`^${cleanUsername}$`, 'i') }
    });

    if (existingUser) {
      return res.status(400).json({ message: 'El nombre de usuario ya está registrado.' });
    }

    // Verificar si el correo electrónico ya existe
    const existingEmail = await User.findOne({ email: cleanEmail });
    if (existingEmail) {
      return res.status(400).json({ message: 'Este correo electrónico ya está registrado con otra cuenta.' });
    }

    const salt = generateSalt();
    const passwordHash = hashPassword(password, salt);

    // Asignar rol admin si el usuario se registra como 'admin' (case-insensitive)
    const role = cleanUsername.toLowerCase() === 'admin' ? 'admin' : 'user';

    const newUser = new User({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      salt,
      role
    });

    await newUser.save();
    res.status(201).json({ message: 'Usuario registrado exitosamente.', username: cleanUsername, role });
  } catch (error) {
    res.status(500).json({ message: 'Error al registrar el usuario.', error: error.message });
  }
});

// B. Iniciar sesión
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Nombre de usuario y contraseña son requeridos.' });
    }

    const cleanUsername = username.trim();

    // Buscar usuario (insensible a mayúsculas/minúsculas)
    const user = await User.findOne({
      username: { $regex: new RegExp(`^${cleanUsername}$`, 'i') }
    });

    if (!user) {
      return res.status(400).json({ message: 'Nombre de usuario o contraseña incorrectos.' });
    }

    // Verificar contraseña
    const hash = hashPassword(password, user.salt);
    if (hash !== user.passwordHash) {
      return res.status(400).json({ message: 'Nombre de usuario o contraseña incorrectos.' });
    }

    res.json({ message: 'Inicio de sesión exitoso.', username: user.username, role: user.role || 'user' });
  } catch (error) {
    res.status(500).json({ message: 'Error al iniciar sesión.', error: error.message });
  }
});

// 1. Obtener todas las recetas (Búsqueda difusa e inteligente por ingredientes y título)
app.get('/api/recipes', async (req, res) => {
  try {
    const { ingredient } = req.query;

    // Obtener todas las recetas de la base de datos
    let recipes = await Recipe.find({}).sort({ createdAt: -1 });

    if (ingredient && ingredient.trim() !== '') {
      const queryNormalized = normalizeString(ingredient);

      // Filtrar recetas aplicando algoritmos de similitud en memoria
      recipes = recipes.filter(recipe => {
        const titleNormalized = normalizeString(recipe.title);
        const descNormalized = normalizeString(recipe.description);

        // A. Coincidencia parcial o completa en título/descripción
        if (titleNormalized.includes(queryNormalized) || descNormalized.includes(queryNormalized)) {
          return true;
        }

        // B. Coincidencia parcial o completa en ingredientes
        const matchIngredients = recipe.ingredients.some(ing => {
          const ingNormalized = normalizeString(ing);
          if (ingNormalized.includes(queryNormalized)) {
            return true;
          }

          // C. Coincidencia difusa palabra por palabra (para errores de ortografía)
          const queryWords = queryNormalized.split(/\s+/);
          const ingWords = ingNormalized.split(/\s+/);

          return queryWords.some(qWord => {
            if (qWord.length < 2) return false; // Evitar coincidir caracteres individuales huérfanos
            return ingWords.some(iWord => {
              if (iWord.length < 2) return false;

              const dist = levenshteinDistance(qWord, iWord);
              // Tolerancia de diferencia: 1 letra para palabras cortas (<=5), 2 letras para palabras largas (>5)
              const maxDiff = iWord.length > 5 ? 2 : 1;
              return dist <= maxDiff;
            });
          });
        });

        if (matchIngredients) return true;

        // D. Coincidencia difusa en el título (palabra por palabra)
        const titleWords = titleNormalized.split(/\s+/);
        const queryWords = queryNormalized.split(/\s+/);

        return queryWords.some(qWord => {
          if (qWord.length < 2) return false;
          return titleWords.some(tWord => {
            if (tWord.length < 2) return false;

            const dist = levenshteinDistance(qWord, tWord);
            const maxDiff = tWord.length > 5 ? 2 : 1;
            return dist <= maxDiff;
          });
        });
      });
    }

    res.json(recipes);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener las recetas.', error: error.message });
  }
});

// 2. Obtener una receta por su ID
app.get('/api/recipes/:id', async (req, res) => {
  try {
    const recipe = await Recipe.findById(req.params.id);
    if (!recipe) {
      return res.status(404).json({ message: 'Receta no encontrada.' });
    }
    res.json(recipe);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener la receta.', error: error.message });
  }
});

// 3. Publicar una nueva receta
app.post('/api/recipes', async (req, res) => {
  try {
    const { title, description, ingredients, instructions, image, difficulty, category, prepTime, cookTime, username } = req.body;

    if (!title || !description || !ingredients || !instructions) {
      return res.status(400).json({ message: 'Los campos título, descripción, ingredientes e instrucciones son obligatorios.' });
    }

    let finalImage = image;
    if (!finalImage || finalImage.trim() === '') {
      // Intentar generar imagen con Imagen 3 si la API Key está configurada
      const generatedPath = await generateImagen3Image(title, description, ingredients);
      finalImage = generatedPath || getDefaultRecipeImage(title, description);
    }

    const newRecipe = new Recipe({
      title,
      description,
      ingredients: Array.isArray(ingredients) ? ingredients.map(i => i.trim()) : [],
      instructions: Array.isArray(instructions) ? instructions.map(p => p.trim()) : [],
      image: finalImage,
      difficulty,
      category: category || 'otros',
      prepTime: Number(prepTime),
      cookTime: Number(cookTime),
      username: username || 'Anónimo'
    });

    await newRecipe.save();
    res.status(201).json(newRecipe);
  } catch (error) {
    res.status(500).json({ message: 'Error al guardar la receta.', error: error.message });
  }
});

// 3.5. Editar una receta existente (Restringido al creador de la receta)
app.put('/api/recipes/:id', async (req, res) => {
  try {
    const { title, description, ingredients, instructions, image, difficulty, category, prepTime, cookTime, username } = req.body;

    const recipe = await Recipe.findById(req.params.id);
    if (!recipe) {
      return res.status(404).json({ message: 'Receta no encontrada.' });
    }

    // Validar propiedad de la receta
    if (recipe.username !== username) {
      return res.status(403).json({ message: 'No tiene permisos para editar esta receta.' });
    }

    if (!title || !description || !ingredients || !instructions) {
      return res.status(400).json({ message: 'Los campos título, descripción, ingredientes e instrucciones son obligatorios.' });
    }

    // Lógica inteligente para la imagen al editar
    let finalImage = image;
    if (!finalImage || finalImage.trim() === '') {
      if (process.env.GEMINI_API_KEY) {
        const generatedPath = await generateImagen3Image(title, description, ingredients);
        finalImage = generatedPath || (recipe.image && (recipe.image.includes('unsplash.com') || recipe.image.includes('/images/recipe-')) ? recipe.image : getDefaultRecipeImage(title, description));
      } else {
        finalImage = recipe.image && (recipe.image.includes('unsplash.com') || recipe.image.includes('/images/recipe-')) ? recipe.image : getDefaultRecipeImage(title, description);
      }
    }

    recipe.title = title;
    recipe.description = description;
    recipe.ingredients = Array.isArray(ingredients) ? ingredients.map(i => i.trim()) : [];
    recipe.instructions = Array.isArray(instructions) ? instructions.map(p => p.trim()) : [];
    recipe.image = finalImage;
    recipe.difficulty = difficulty;
    if (category) recipe.category = category;
    recipe.prepTime = Number(prepTime);
    recipe.cookTime = Number(cookTime);

    await recipe.save();
    res.json(recipe);
  } catch (error) {
    res.status(500).json({ message: 'Error al editar la receta.', error: error.message });
  }
});

// 3.8. Eliminar una receta existente (Autorizado por contraseña de admin o por propiedad de la receta)
app.delete('/api/recipes/:id', async (req, res) => {
  try {
    const adminPassword = req.headers['x-admin-password'] || req.query.adminPassword;
    const requesterUsername = req.headers['x-username'] || req.query.username;

    const recipe = await Recipe.findById(req.params.id);
    if (!recipe) {
      return res.status(404).json({ message: 'Receta no encontrada.' });
    }

    let isAuthorized = false;
    let authReason = '';

    // 1. Validar por contraseña de administrador (de .env)
    const configuredAdminPassword = process.env.ADMIN_DELETE_PASSWORD || 'admin1234';
    if (adminPassword && adminPassword === configuredAdminPassword) {
      isAuthorized = true;
      authReason = 'contraseña de administrador correcta';
    }

    // 2. Validar por propiedad de la receta (el creador de la receta)
    if (!isAuthorized && requesterUsername && recipe.username === requesterUsername) {
      isAuthorized = true;
      authReason = `propietario de la receta (${requesterUsername})`;
    }

    if (!isAuthorized) {
      return res.status(403).json({
        message: 'Contraseña de administrador incorrecta o no tiene permisos para eliminar esta receta.'
      });
    }

    // Proceder con la eliminación de la receta
    await Recipe.findByIdAndDelete(req.params.id);

    // Eliminación en cascada: Borrar comentarios y calificaciones asociados a esta receta
    const deleteCommentsResult = await Comment.deleteMany({ recipeId: req.params.id });
    console.log(`Receta ${req.params.id} eliminada con éxito (${authReason}). Comentarios borrados: ${deleteCommentsResult.deletedCount}`);

    res.json({ message: 'Receta y sus comentarios asociados eliminados correctamente.' });
  } catch (error) {
    res.status(500).json({ message: 'Error al eliminar la receta.', error: error.message });
  }
});

// 4. Obtener comentarios de una receta
app.get('/api/recipes/:id/comments', async (req, res) => {
  try {
    const comments = await Comment.find({ recipeId: req.params.id }).sort({ createdAt: -1 });
    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener los comentarios.', error: error.message });
  }
});

// 5. Agregar un comentario y calificar una receta (Recalcula promedio automáticamente)
app.post('/api/recipes/:id/comments', async (req, res) => {
  try {
    const recipeId = req.params.id;
    const { username, comment, rating } = req.body;

    if (!username || !comment || !rating) {
      return res.status(400).json({ message: 'Nombre de usuario, comentario y calificación son requeridos.' });
    }

    const recipe = await Recipe.findById(recipeId);
    if (!recipe) {
      return res.status(404).json({ message: 'Receta no encontrada.' });
    }

    // Guardar el nuevo comentario
    const newComment = new Comment({
      recipeId,
      username,
      comment,
      rating: Number(rating)
    });
    await newComment.save();

    // Recalcular el rating promedio de la receta
    const comments = await Comment.find({ recipeId });
    const sum = comments.reduce((acc, curr) => acc + curr.rating, 0);
    recipe.ratingAverage = Number((sum / comments.length).toFixed(1));
    await recipe.save();

    res.status(201).json({ comment: newComment, ratingAverage: recipe.ratingAverage });
  } catch (error) {
    res.status(500).json({ message: 'Error al agregar el comentario.', error: error.message });
  }
});

// --- Siembra Inicial de Datos NoSQL ---
async function seedDatabase() {
  try {
    const seeds = [
      {
        title: 'Tacos al Pastor Tradicionales',
        description: 'Los auténticos tacos de carne de cerdo adobada con achiote y chiles, servidos sobre tortillas calientes con piña caramelizada, cebolla y cilantro.',
        ingredients: [
          '1 kg carne de cerdo (lomo o cabeza)',
          '100g pasta de achiote',
          '5 chiles guajillo',
          '1/2 taza de jugo de piña',
          '1/4 taza de vinagre blanco',
          '3 dientes de ajo',
          '1/2 piña fresca en rebanadas',
          '24 tortillas de maíz',
          '1 cebolla blanca picada',
          '1 taza de cilantro fresco picado',
          'Limones y salsa al gusto'
        ],
        instructions: [
          'Hervir los chiles guajillo por 8 minutos hasta que se suavicen.',
          'Licuar los chiles con el achiote, el jugo de piña, vinagre y ajo hasta lograr un adobo terso.',
          'Marinar las rebanadas de carne con el adobo durante 2 horas en refrigeración.',
          'Cocinar la carne en una sartén caliente con aceite hasta dorar bien los bordes, luego cortarla finamente.',
          'Asar las rebanadas de piña en la misma sartén hasta caramelizarlas.',
          'Armar los tacos con la carne picada, piña, cebolla, cilantro y un toque de limón.'
        ],
        image: '/images/tacos_al_pastor.png',
        difficulty: 'media',
        prepTime: 25,
        cookTime: 35,
        ratingAverage: 5.0,
        username: 'Anónimo'
      },
      {
        title: 'Auténtica Pasta Carbonara',
        description: 'La clásica receta romana preparada de manera tradicional con yema de huevo fresco, queso pecorino romano rallado y crujiente guanciale.',
        ingredients: [
          '200g spaghetti de sémola',
          '100g guanciale o panceta en cubos',
          '3 yemas de huevo',
          '1 huevo entero',
          '50g queso Pecorino Romano',
          'Pimienta negra recién molida',
          'Sal gruesa para el agua de cocción'
        ],
        instructions: [
          'Hervir los spaghetti en agua con sal hasta que queden al dente.',
          'Dorar el guanciale en una sartén a fuego medio hasta que esté crujiente (sin añadir aceite).',
          'En un bol, batir las yemas de huevo y el huevo entero con el queso rallado y mucha pimienta molida.',
          'Mezclar la pasta caliente en la sartén con el guanciale para impregnar los sabores.',
          'Apartar la sartén del fuego y verter la crema de huevo y queso, agregando agua de la pasta poco a poco para crear una salsa sedosa sin cuajar el huevo.',
          'Servir inmediatamente con Pecorino adicional por encima.'
        ],
        image: '/images/pasta_carbonara.png',
        difficulty: 'media',
        prepTime: 10,
        cookTime: 15,
        ratingAverage: 4.8,
        username: 'Anónimo'
      },
      {
        title: 'Tarta de Limón con Merengue',
        description: 'Una masa quebrada dulce y crujiente, rellena de una crema de limón cítrica e intensa, coronada con un merengue suizo dorado y aireado.',
        ingredients: [
          '200g harina de trigo',
          '100g mantequilla fría sin sal',
          '150g azúcar blanca',
          '150ml jugo de limón amarillo fresco',
          '1 cucharada de ralladura de limón',
          '4 huevos enteros',
          '3 yemas de huevo',
          '220g azúcar para el merengue',
          '4 claras de huevo a temperatura ambiente'
        ],
        instructions: [
          'Hacer una masa quebrada uniendo la harina, mantequilla fría, una yema y un poco de agua. Refrigerar por 30 minutos.',
          'Estirar la masa en un molde, pinchar el fondo y hornear a 180°C con peso por 15 minutos. Dejar enfriar.',
          'Cocinar a fuego bajo el jugo de limón, ralladura, azúcar, huevos y yemas en una olla hasta espesar. Verter sobre la masa.',
          'Batir las claras con el azúcar a baño María hasta que se disuelva, luego batir a velocidad alta hasta formar picos firmes y brillantes.',
          'Decorar la tarta con el merengue y dorar los picos con un soplete o bajo el grill del horno por 2 minutos.'
        ],
        image: '/images/tarta_de_limon.png',
        difficulty: 'alta',
        prepTime: 40,
        cookTime: 25,
        ratingAverage: 4.9,
        username: 'Anónimo'
      },
      {
        title: 'Banderillas Crujientes de Queso',
        description: 'Deliciosas banderillas de queso mozzarella empanizadas con panko y fritas a la perfección, crujientes por fuera y con el queso derretido por dentro.',
        ingredients: [
          '400g queso mozzarella en bloque',
          '1 taza de harina de trigo',
          '2 huevos batidos',
          '1.5 tazas de pan molido estilo Panko',
          'Aceite vegetal abundante para freír',
          'Palitos de madera para brocheta'
        ],
        instructions: [
          'Cortar el bloque de queso mozzarella en barras gruesas de unos 8-10 cm de largo.',
          'Insertar cada barra de queso firmemente en un palito de madera.',
          'Pasar cada brocheta por harina de trigo, asegurando cubrir todos los lados para que el empanizado se adhiera.',
          'Sumergir en el huevo batido y después rodar por el panko, presionando suavemente para lograr una cobertura firme.',
          'Congelar las banderillas armadas durante 15 minutos para evitar que el queso se salga de inmediato al freír.',
          'Calentar abundante aceite en una olla y freír las banderillas de 2 en 2 por 1 a 2 minutos hasta que estén perfectamente doradas. Servir calientes.'
        ],
        difficulty: 'fácil',
        prepTime: 15,
        cookTime: 10,
        ratingAverage: 4.7,
        username: 'Chefjohanyyy'
      },
      {
        title: 'Ensalada Caprese con Pesto',
        description: 'Una fresca y colorida ensalada italiana clásica con rodajas de tomate maduro, queso mozzarella fresca de búfala y hojas de albahaca, aderezada con pesto casero de piñones.',
        ingredients: [
          '3 tomates maduros medianos',
          '250g queso mozzarella fresca de búfala',
          '1 taza de hojas de albahaca fresca',
          '1/3 taza de aceite de oliva extra virgen',
          '2 cucharadas de piñones tostados',
          '1 diente de ajo',
          '1/4 taza de queso parmesano rallado',
          'Sal y pimienta negra al gusto'
        ],
        instructions: [
          'Lavar y cortar los tomates y el queso mozzarella fresca en rodajas uniformes de aproximadamente 1 cm de grosor.',
          'Para el pesto: licuar las hojas de albahaca con los piñones, el ajo, el parmesano, sal, pimienta y el aceite de oliva hasta lograr una salsa emulsionada.',
          'Colocar en un plato extendido alternando una rodaja de tomate, una rodaja de mozzarella y una hoja de albahaca fresca en forma de abanico.',
          'Rociar generosamente la ensalada con el pesto de albahaca casero.',
          'Sazonar con un toque extra de pimienta negra recién molida y servir de inmediato a temperatura ambiente.'
        ],
        difficulty: 'fácil',
        prepTime: 10,
        cookTime: 0,
        ratingAverage: 4.9,
        username: 'ChefPaco'
      },
      {
        title: 'Salmón Glaseado con Miel y Ajo',
        description: 'Filetes de salmón fresco sellados a la sartén y bañados en una salsa dulce y aromática de miel, ajo picado, salsa de soya y un toque cítrico de limón.',
        ingredients: [
          '4 filetes de salmón fresco con piel',
          '4 dientes de ajo finamente picados',
          '3 cucharadas de miel de abejas pura',
          '2 cucharadas de salsa de soya baja en sodio',
          '1 cucharada de jugo de limón amarillo fresco',
          '1 cucharada de mantequilla sin sal',
          'Cebollín picado para decorar'
        ],
        instructions: [
          'Secar bien los filetes de salmón y sazonar con sal y pimienta de ambos lados.',
          'Calentar una sartén antiadherente a fuego medio-alto y sellar el salmón, empezando con la piel hacia abajo, por unos 4 minutos. Voltear y cocinar 3 minutos más. Retirar y reservar.',
          'En la misma sartén, reducir el fuego a medio, derretir la mantequilla y dorar el ajo picado por 1 minuto sin que se queme.',
          'Agregar la miel, la salsa de soya y el jugo de limón a la sartén, mezclando bien y dejando que hierva a fuego bajo por 2 minutos hasta que espese un poco.',
          'Regresar el salmón a la sartén y bañarlo constantemente con la salsa glaseada caliente por 1 minuto adicional.',
          'Servir en platos individuales decorando con el cebollín picado y un toque extra del glaseado caliente.'
        ],
        difficulty: 'media',
        prepTime: 10,
        cookTime: 12,
        ratingAverage: 5.0,
        username: 'Alejandro'
      },
      {
        title: 'Sopa Ramen de Pollo y Huevo',
        description: 'Un reconfortante tazón de fideos ramen en un caldo de pollo sazonado con jengibre fresco y salsa de soya, acompañado de pollo tierno y huevo cocido marinado.',
        ingredients: [
          '2 paquetes de fideos ramen de trigo',
          '1 pechuga de pollo cocida y deshebrada',
          '4 tazas de caldo de pollo natural sin grasa',
          '2 huevos cocidos medianos con yema cremosa',
          '1 trozo de jengibre fresco de 2 cm rallado',
          '3 cucharadas de salsa de soya',
          '1 cucharada de aceite de sésamo',
          '1 cebollín fresco picado en rodajas delgadas'
        ],
        instructions: [
          'En una olla mediana, calentar el aceite de sésamo y saltear el jengibre rallado por 1 minuto.',
          'Agregar el caldo de pollo, la salsa de soya y dejar que suelte el hervor. Reducir el fuego y cocinar tapado por 10 minutos.',
          'Hervir los fideos ramen directamente en el caldo por aproximadamente 3 minutos hasta que estén suaves.',
          'Dividir los fideos en dos tazones grandes y hondos, y rellenar con el caldo caliente.',
          'Acomodar el pollo deshebrado sobre los fideos, colocar medio huevo cocido en cada plato y decorar con abundantes rodajas de cebollín fresco.'
        ],
        difficulty: 'media',
        prepTime: 15,
        cookTime: 20,
        ratingAverage: 4.8,
        username: 'Jahir'
      },
      {
        title: 'Desayuno Americano Completo',
        description: 'El clásico desayuno matutino con huevos estrellados con yema tierna, tiras de tocino crujiente, papas hashbrown doradas y tostadas con mantequilla.',
        ingredients: [
          '4 huevos frescos',
          '6 tiras de tocino de cerdo de buen grosor',
          '2 papas medianas ralladas',
          '4 rebanadas de pan de caja artesanal',
          '2 cucharadas de mantequilla sin sal',
          'Sal y pimienta negra al gusto'
        ],
        instructions: [
          'Colocar las tiras de tocino en una sartén fría a fuego medio y cocinar volteando constantemente hasta que queden crujientes y doradas. Retirar sobre papel absorbente.',
          'Retirar la mayor parte de la grasa de la sartén, dejando solo una capa delgada. Agregar las papas ralladas previamente escurridas, sazonar con sal y pimienta, y dorar de ambos lados hasta hacer una tortita hashbrown crujiente.',
          'En otra sartén pequeña, derretir una cucharada de mantequilla a fuego bajo y cocinar los huevos estrellados con cuidado para mantener la yema tierna.',
          'Tostar el pan de caja y untarle el resto de la mantequilla caliente.',
          'Servir en un plato grande los huevos estrellados sazonados, acompañados de las tiras de tocino crujiente, la hashbrown dorada y las tostadas calientes.'
        ],
        difficulty: 'fácil',
        prepTime: 10,
        cookTime: 15,
        ratingAverage: 4.6,
        username: 'ChefPaco'
      },
      {
        title: 'Jugo Verde Energizante',
        description: 'Un jugo natural fresco, nutritivo y lleno de vitaminas elaborado con manzana verde, apio crujiente, espinacas tiernas, pepino fresco y un toque cítrico de jengibre.',
        ingredients: [
          '1 manzana verde Granny Smith en trozos',
          '2 tallos de apio limpios',
          '1 taza de hojas de espinaca fresca',
          '1/2 pepino fresco con cáscara',
          '1/2 cucharadita de jengibre fresco rallado',
          '1.5 tazas de agua de coco o agua purificada fría'
        ],
        instructions: [
          'Lavar muy bien todas las frutas y verduras bajo el chorro de agua fría.',
          'Cortar la manzana, el apio y el pepino en trozos medianos adecuados para su licuadora.',
          'Colocar todos los ingredientes en el vaso de la licuadora, incluyendo las espinacas, el jengibre y el agua de coco fría.',
          'Licuar a velocidad máxima durante 1.5 a 2 minutos hasta obtener una mezcla tersa y sin grumos.',
          'Servir inmediatamente en un vaso alto con hielo para disfrutar de todos sus nutrientes frescos y activos.'
        ],
        difficulty: 'fácil',
        prepTime: 10,
        cookTime: 0,
        ratingAverage: 4.8,
        username: 'Alejandro'
      },
      {
        title: 'Arroz Chaufa de Mariscos',
        description: 'Arroz frito al wok de estilo chifa peruano-chino, saltado a fuego alto con camarones jugosos, pulpo tierno, cebollín, tortilla de huevo y salsa de soya.',
        ingredients: [
          '3 tazas de arroz blanco cocido frío (del día anterior)',
          '200g camarones medianos limpios',
          '150g pulpo cocido picado en trozos',
          '2 huevos batidos',
          '1 taza de cebollín (cebolla de verdeo) picado fino',
          '4 cucharadas de salsa de soya premium',
          '1 cucharada de aceite de sésamo',
          '1 cucharadita de jengibre molido'
        ],
        instructions: [
          'En un wok o sartén grande muy caliente con un chorrito de aceite, agregar los huevos batidos y hacer una tortilla delgada. Picarla en trozos con la espátula y retirar.',
          'En el mismo wok a fuego muy alto, agregar otro chorro de aceite y saltear los camarones y el pulpo con el jengibre molido durante 3 minutos hasta dorar.',
          'Añadir el arroz blanco frío al wok deshaciendo los grumos y saltear mezclando enérgicamente para incorporar los mariscos por 2 minutos.',
          'Incorporar los trozos de tortilla de huevo y el cebollín picado al wok.',
          'Rociar la salsa de soya y el aceite de sésamo por los bordes del wok, saltear a fuego máximo durante 1 minuto adicional para ahumar los sabores y servir bien caliente.'
        ],
        difficulty: 'media',
        prepTime: 15,
        cookTime: 10,
        ratingAverage: 4.9,
        username: 'Jahir'
      },
      {
        title: 'Cheesecake de Frutos Rojos',
        description: 'Un clásico pay de queso horneado extra cremoso sobre una base crujiente de galletas molidas, cubierto con una brillante salsa dulce de fresas y arándanos frescos.',
        ingredients: [
          '600g queso crema a temperatura ambiente',
          '200g galletas dulces tipo María molidas',
          '80g mantequilla sin sal derretida',
          '150g azúcar blanca granulada',
          '100ml crema para batir',
          '3 huevos grandes',
          '1 cucharadita de extracto de vainilla puro',
          '1 taza de salsa artesanal de frutos rojos (fresa, arándano, frambuesa)'
        ],
        instructions: [
          'Mezclar las galletas molidas con la mantequilla derretida hasta lograr una consistencia de arena húmeda. Presionar sobre la base de un molde desmontable de 20 cm y hornear a 180°C por 10 minutos. Dejar enfriar.',
          'Para el relleno: batir el queso crema con el azúcar y la vainilla a velocidad media hasta que no tenga grumos. Agregar la crema para batir y los huevos uno a uno, batiendo lo mínimo necesario para integrar.',
          'Verter la mezcla de queso sobre la base de galleta fría y envolver la base exterior del molde con doble papel de aluminio.',
          'Colocar el molde dentro de una charola profunda con agua caliente y hornear a baño María a 160°C durante 60 a 70 minutos hasta que los bordes estén firmes y el centro ligeramente tembloroso.',
          'Apagar el horno y dejar enfriar el cheesecake dentro con la puerta entreabierta por 1 hora. Refrigerar por un mínimo de 6 horas.',
          'Desmoldar con cuidado, cubrir toda la superficie superior con la salsa brillante de frutos rojos y servir frío.'
        ],
        difficulty: 'alta',
        prepTime: 30,
        cookTime: 70,
        ratingAverage: 5.0,
        username: 'Alejandro'
      }
    ];

    const categoryMapping = {
      'Tacos al Pastor Tradicionales': 'cena',
      'Auténtica Pasta Carbonara': 'almuerzo',
      'Tarta de Limón con Merengue': 'postre',
      'Banderillas Crujientes de Queso': 'cena',
      'Ensalada Caprese con Pesto': 'almuerzo',
      'Salmón Glaseado con Miel y Ajo': 'almuerzo',
      'Sopa Ramen de Pollo y Huevo': 'almuerzo',
      'Desayuno Americano Completo': 'desayuno',
      'Jugo Verde Energizante': 'desayuno',
      'Arroz Chaufa de Mariscos': 'almuerzo',
      'Cheesecake de Frutos Rojos': 'postre'
    };

    let insertedCount = 0;
    for (const seed of seeds) {
      // Verificar si la receta ya existe por su título (insensible a mayúsculas/minúsculas)
      const existing = await Recipe.findOne({
        title: { $regex: new RegExp(`^${seed.title.trim()}$`, 'i') }
      });
      if (!existing) {
        // Si no tiene imagen estática local, asignarle su imagen Unsplash automáticamente
        if (!seed.image || seed.image === '') {
          seed.image = getDefaultRecipeImage(seed.title, seed.description);
        }
        
        // Asignar categoría mapeada
        seed.category = categoryMapping[seed.title] || 'otros';
        
        const newRecipe = new Recipe(seed);
        await newRecipe.save();
        insertedCount++;
      }
    }
    if (insertedCount > 0) {
      console.log(`¡Siembra de recetas completada! Se añadieron ${insertedCount} nuevas recetas gourmet.`);
    }
  } catch (error) {
    console.error('Error al sembrar la base de datos:', error);
  }
}

// Iniciar el servidor
app.listen(PORT, () => {
  console.log(`===================================================`);
  console.log(` El servidor de EL SAZÓN ÚNICO está activo.`);
  console.log(` Dirección local: http://localhost:${PORT}`);
  console.log(`===================================================`);
});

// Migración de recetas existentes con la imagen por defecto antigua
async function migrateRecipeImages() {
  try {
    const oldImageUrl = 'https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80';
    const vegetableFallbackUrl = 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=800&q=80';

    // A. Migración de imágenes antiguas y fallbacks vegetales incorrectos
    const recipesToMigrate = await Recipe.find({
      $or: [
        { image: oldImageUrl },
        { image: vegetableFallbackUrl },
        { image: { $regex: /photo-1498837167922/ } }
      ]
    });

    if (recipesToMigrate.length > 0) {
      console.log(`Re-evaluando y migrando ${recipesToMigrate.length} recetas con imágenes antiguas/fallbacks...`);
      for (const recipe of recipesToMigrate) {
        const newImage = getDefaultRecipeImage(recipe.title, recipe.description);
        console.log(`Receta "${recipe.title}": Imagen antigua -> "${newImage}"`);
        recipe.image = newImage;
        await recipe.save();
      }
      console.log('¡Migración de imágenes completada exitosamente!');
    }

    // A2. Re-evaluación de imágenes para recetas que tienen la imagen de galletas (cookies) pero corresponden a pasteles o cheesecakes
    const cookiesImageUrl = 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80';
    const recipesWithCookiesImage = await Recipe.find({
      $or: [
        { image: cookiesImageUrl },
        { image: { $regex: /photo-1499636136210/ } }
      ]
    });

    if (recipesWithCookiesImage.length > 0) {
      console.log(`Re-evaluando ${recipesWithCookiesImage.length} recetas con imagen de galletas para ver si corresponden a pasteles/tartas/cheesecakes...`);
      let migratedCount = 0;
      for (const recipe of recipesWithCookiesImage) {
        const newImage = getDefaultRecipeImage(recipe.title, recipe.description);
        if (newImage !== recipe.image) {
          console.log(`Receta "${recipe.title}": Re-clasificada de galletas a pasteles/cheesecakes -> "${newImage}"`);
          recipe.image = newImage;
          await recipe.save();
          migratedCount++;
        }
      }
      if (migratedCount > 0) {
        console.log(`¡Migración de galletas a pasteles completada! Se actualizaron ${migratedCount} recetas.`);
      }
    }

    // A3. Re-evaluación de imágenes para recetas que tienen la imagen de fallback general (gourmet flat-lay) pero ahora coinciden con una categoría específica
    const fallbackImageUrl = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80';
    const recipesWithFallbackImage = await Recipe.find({
      $or: [
        { image: fallbackImageUrl },
        { image: { $regex: /photo-1504674900247/ } }
      ]
    });

    if (recipesWithFallbackImage.length > 0) {
      console.log(`Re-evaluando ${recipesWithFallbackImage.length} recetas con imagen de fallback general para ver si corresponden a una categoría específica...`);
      let fallbackMigratedCount = 0;
      for (const recipe of recipesWithFallbackImage) {
        const newImage = getDefaultRecipeImage(recipe.title, recipe.description);
        if (newImage !== recipe.image) {
          console.log(`Receta "${recipe.title}": Re-clasificada de fallback a categoría -> "${newImage}"`);
          recipe.image = newImage;
          await recipe.save();
          fallbackMigratedCount++;
        }
      }
      if (fallbackMigratedCount > 0) {
        console.log(`¡Migración de fallback general a categorías específicas completada! Se actualizaron ${fallbackMigratedCount} recetas.`);
      }
    }

    // A4. Re-evaluación de imágenes para recetas que tienen URLs de prueba o rotas de 'share.google'
    const recipesWithDummyUrls = await Recipe.find({
      image: { $regex: /share\.google/ }
    });

    if (recipesWithDummyUrls.length > 0) {
      console.log(`Re-evaluando ${recipesWithDummyUrls.length} recetas con URLs de prueba 'share.google' para asignarles imágenes reales...`);
      let dummyMigratedCount = 0;
      for (const recipe of recipesWithDummyUrls) {
        const newImage = getDefaultRecipeImage(recipe.title, recipe.description);
        console.log(`Receta "${recipe.title}": URL de prueba -> "${newImage}"`);
        recipe.image = newImage;
        await recipe.save();
        dummyMigratedCount++;
      }
      if (dummyMigratedCount > 0) {
        console.log(`¡Migración de URLs de prueba completada! Se actualizaron ${dummyMigratedCount} recetas.`);
      }
    }

    // A5. Re-evaluación completa de imágenes de Unsplash para corregir cualquier clasificación previa errónea
    const allUnsplashRecipes = await Recipe.find({
      image: { $regex: /unsplash\.com/ }
    });

    if (allUnsplashRecipes.length > 0) {
      console.log(`Re-evaluando ${allUnsplashRecipes.length} recetas con imágenes de Unsplash para corregir clasificaciones...`);
      let correctedCount = 0;
      for (const recipe of allUnsplashRecipes) {
        const newImage = getDefaultRecipeImage(recipe.title, recipe.description);
        if (newImage !== recipe.image) {
          console.log(`Receta "${recipe.title}": Corrección de imagen -> "${newImage}"`);
          recipe.image = newImage;
          await recipe.save();
          correctedCount++;
        }
      }
      if (correctedCount > 0) {
        console.log(`¡Corrección de imágenes de Unsplash completada! Se actualizaron ${correctedCount} recetas.`);
      }
    }

    // B. Migración de autores vacíos a 'Anónimo'
    const recipesWithoutUser = await Recipe.find({ username: { $exists: false } });
    if (recipesWithoutUser.length > 0) {
      console.log(`Migrando ${recipesWithoutUser.length} recetas sin autor a 'Anónimo'...`);
      for (const recipe of recipesWithoutUser) {
        recipe.username = 'Anónimo';
        await recipe.save();
      }
      console.log('¡Migración de autores de recetas completada!');
    }

    // C. Migración de roles de usuarios y bootstrap del administrador
    console.log('Verificando roles de usuarios en base de datos...');

    // 1. Asignar 'user' por defecto a quienes no tengan el campo role
    const usersWithoutRole = await User.find({ role: { $exists: false } });
    if (usersWithoutRole.length > 0) {
      console.log(`Migrando ${usersWithoutRole.length} usuarios sin rol a 'user'...`);
      for (const user of usersWithoutRole) {
        user.role = 'user';
        await user.save();
      }
    }

    // 2. Asegurar que el usuario 'admin' (case-insensitive) tenga el rol de 'admin'
    const adminUser = await User.findOne({
      username: { $regex: new RegExp(`^admin$`, 'i') }
    });
    if (adminUser && adminUser.role !== 'admin') {
      console.log(`Asignando rol de 'admin' al usuario existente '${adminUser.username}'...`);
      adminUser.role = 'admin';
      await adminUser.save();
    }

    // 3. Migración de usuarios antiguos para asignarles un correo Gmail temporal y evitar colisiones únicas
    const usersWithoutEmail = await User.find({ email: { $exists: false } });
    if (usersWithoutEmail.length > 0) {
      console.log(`Migrando ${usersWithoutEmail.length} usuarios sin correo electrónico...`);
      for (const user of usersWithoutEmail) {
        const safeName = user.username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        user.email = `${safeName || 'usuario'}@gmail.com`;
        await user.save();
        console.log(`Usuario "${user.username}": Correo temporal asignado -> "${user.email}"`);
      }
      console.log('¡Migración de correos electrónicos completada!');
    }
    console.log('¡Verificación y migración de roles de usuario completada!');

    // 4. Migración de recetas existentes para asignarles categoría
    const recipesWithoutCategory = await Recipe.find({ category: { $exists: false } });
    if (recipesWithoutCategory.length > 0) {
      console.log(`Migrando ${recipesWithoutCategory.length} recetas sin categoría...`);
      const seedCategoryMapping = {
        'tacos al pastor tradicionales': 'cena',
        'autentica pasta carbonara': 'almuerzo',
        'tarta de limon con merengue': 'postre',
        'banderillas crujientes de queso': 'cena',
        'ensalada caprese con pesto': 'almuerzo',
        'salmon glaseado con miel y ajo': 'almuerzo',
        'sopa ramen de pollo y huevo': 'almuerzo',
        'desayuno americano completo': 'desayuno',
        'jugo verde energizante': 'desayuno',
        'arroz chaufa de mariscos': 'almuerzo',
        'cheesecake de frutos rojos': 'postre'
      };

      for (const recipe of recipesWithoutCategory) {
        const titleNormalized = recipe.title.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        let category = seedCategoryMapping[titleNormalized];

        if (!category) {
          const titleText = normalizeString(recipe.title);
          const combinedText = normalizeString(recipe.title + ' ' + (recipe.description || ''));
          
          if (
            titleText.includes('desayuno') || 
            titleText.includes('huevo') || 
            titleText.includes('jugo') || 
            titleText.includes('pan') || 
            titleText.includes('waffle') || 
            titleText.includes('cafe') ||
            combinedText.includes('desayuno')
          ) {
            category = 'desayuno';
          } else if (
            titleText.includes('tarta') || 
            titleText.includes('pastel') || 
            titleText.includes('cheesecake') || 
            titleText.includes('postre') || 
            titleText.includes('dulce') || 
            titleText.includes('galleta') || 
            titleText.includes('cookie') || 
            titleText.includes('helado') || 
            titleText.includes('flan') || 
            titleText.includes('pay') || 
            titleText.includes('pie')
          ) {
            category = 'postre';
          } else if (
            titleText.includes('taco') || 
            titleText.includes('cena') || 
            titleText.includes('banderilla') || 
            titleText.includes('quesadilla')
          ) {
            category = 'cena';
          } else if (
            titleText.includes('pasta') || 
            titleText.includes('spaghetti') || 
            titleText.includes('arroz') || 
            titleText.includes('chaufa') || 
            titleText.includes('salmon') || 
            titleText.includes('ramen') || 
            titleText.includes('sopa') || 
            titleText.includes('ensalada') || 
            titleText.includes('almuerzo')
          ) {
            category = 'almuerzo';
          } else {
            category = 'otros';
          }
        }
        
        recipe.category = category;
        await recipe.save();
        console.log(`Receta "${recipe.title}": Categoría asignada -> "${category}"`);
      }
      console.log('¡Migración de categorías de recetas completada!');
    }
  } catch (error) {
    console.error('Error al realizar las migraciones en base de datos:', error);
  }
}

// Fin de archivo de servidor
