/**
 * Módulo de Categorización y Asignación de Imágenes de Comida (Gourmet)
 * 
 * Este módulo contiene un catálogo sumamente extenso de categorías y subcategorías gastronómicas,
 * mapeadas a imágenes premium de alta definición de Unsplash. Utiliza algoritmos de emparejamiento
 * inteligente basados en expresiones regulares con límites de palabra (\b) para evitar colisiones.
 * 
 * PREPARADO PARA EL FUTURO:
 * Para activar este módulo en la web, siga los pasos descritos al final de este archivo.
 */

// Normalizar texto (quitar acentos, diacríticos, pasar a minúsculas y limpiar caracteres especiales)
function normalizeString(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remueve acentos (ej: á -> a, ñ -> n)
    .replace(/[^a-z0-9\s]/g, "")     // Conserva solo letras, números y espacios
    .trim();
}

// Configuración jerárquica de categorías, subcategorías y sus respectivas imágenes premium de Unsplash
export const recipeCategories = [
  {
    name: 'Pescados y Mariscos',
    keywords: [
      'pescado', 'marisco', 'camaron', 'salmon', 'pulpo', 'atun', 'mar', 'ceviche', 'camarones',
      'paella', 'sushi', 'langosta', 'ostion', 'calamar', 'mariscos', 'cangrejo', 'mejillones'
    ],
    image: 'https://images.unsplash.com/photo-1485921325814-a5341db7c139?auto=format&fit=crop&w=800&q=80', // Mariscos y pescados a la parrilla
    subcategories: [
      {
        name: 'Salmón',
        keywords: ['salmon'],
        image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80' // Salmón glaseado gourmet
      },
      {
        name: 'Sushi',
        keywords: ['sushi', 'maki', 'rollos'],
        image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80' // Set de sushi gourmet
      },
      {
        name: 'Ceviche',
        keywords: ['ceviche', 'cebiche'],
        image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80' // Ceviche peruano fresco
      },
      {
        name: 'Paella',
        keywords: ['paella'],
        image: 'https://images.unsplash.com/photo-1534080391025-096d009f99e9?auto=format&fit=crop&w=800&q=80' // Paella marinera tradicional
      }
    ]
  },
  {
    name: 'Ensaladas y Comida Saludable',
    keywords: [
      'ensalada', 'sano', 'vegetal', 'verdura', 'aguacate', 'bowl', 'tomate', 'lechuga', 'vegano',
      'vegetariano', 'ensaladas', 'espinaca', 'brocoli', 'zanahoria', 'saludable', 'fit', 'quinoa', 'huerto'
    ],
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80', // Ensalada y bowl saludable colorido
    subcategories: [
      {
        name: 'Ensalada Verde o César',
        keywords: ['cesar', 'verde', 'lechuga', 'espinacas', 'fresca'],
        image: 'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?auto=format&fit=crop&w=800&q=80' // Ensalada verde fresca
      },
      {
        name: 'Ensalada Caprese',
        keywords: ['caprese', 'tomate', 'mozzarella', 'pesto'],
        image: 'https://images.unsplash.com/photo-1592417817098-8f3d6eb19675?auto=format&fit=crop&w=800&q=80' // Ensalada caprese italiana
      }
    ]
  },
  {
    name: 'Sopas, Caldos y Cremas',
    keywords: [
      'sopa', 'caldo', 'crema', 'guisado', 'ramen', 'consome', 'cremas', 'pozole', 'menudo',
      'ajiaco', 'gazpacho', 'potaje', 'chiri', 'caldos'
    ],
    image: 'https://images.unsplash.com/photo-1547592165-e1d17fed6006?auto=format&fit=crop&w=800&q=80', // Sopa de verduras y cremas caliente
    subcategories: [
      {
        name: 'Ramen',
        keywords: ['ramen', 'fideos', 'shoyu', 'miso'],
        image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80' // Ramen japonés tradicional
      },
      {
        name: 'Caldos y Pozoles tradicionales',
        keywords: ['caldo', 'pozole', 'menudo', 'consome', 'asopado'],
        image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=80' // Tazón de caldo de pollo casero mexicano
      }
    ]
  },
  {
    name: 'Pastas y Cocina Italiana',
    keywords: [
      'pasta', 'spaghetti', 'tallarines', 'macarrones', 'carbonara', 'pizza', 'lasana', 'italiana',
      'ravioles', 'fetuccini', 'gnocchi', 'lasagna', 'bolonesa', 'alfredo', 'pesto', 'penne'
    ],
    image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', // Pasta con salsa roja y albahaca
    subcategories: [
      {
        name: 'Pizza',
        keywords: ['pizza', 'pizzas', 'focaccia'],
        image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80' // Pizza gourmet de pepperoni y queso
      },
      {
        name: 'Lasaña / Lasagna',
        keywords: ['lasana', 'lasagna'],
        image: 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?auto=format&fit=crop&w=800&q=80' // Lasaña recién horneada gratinada
      },
      {
        name: 'Pasta Carbonara o Alfredo',
        keywords: ['carbonara', 'alfredo', 'queso', 'crema', 'tocino'],
        image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?auto=format&fit=crop&w=800&q=80' // Tallarines carbonara cremosos
      }
    ]
  },
  {
    name: 'Arroz, Granos y Guarniciones',
    keywords: [
      'arroz', 'lentejas', 'frijoles', 'quinoa', 'garbanzos', 'granos', 'risotto', 'pures', 'pure', 'guarnicion',
      'legumbres', 'caraotas', 'porotos', 'semola'
    ],
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80', // Plato de arroz frito aromático
    subcategories: [
      {
        name: 'Arroz Frito / Chaufa',
        keywords: ['chaufa', 'frito', 'wok', 'arroz frito'],
        image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80' // Arroz frito al estilo asiático
      },
      {
        name: 'Lentejas y Frijoles',
        keywords: ['lentejas', 'frijoles', 'caraotas', 'porotos', 'garbanzos', 'habas'],
        image: 'https://images.unsplash.com/photo-1547058886-af77818bc9a8?auto=format&fit=crop&w=800&q=80' // Tazón de legumbres calientes
      }
    ]
  },
  {
    // Evaluada antes de otras categorías saladas para evitar falsos positivos con ingredientes dulces
    name: 'Carnes, Parrilla y Aves',
    keywords: [
      'carne', 'pierna', 'pollo', 'res', 'cerdo', 'asado', 'lomo', 'jamon', 'taco', 'pastor', 'bife',
      'chuleta', 'costilla', 'milanesa', 'bistec', 'albondiga', 'pavo', 'cordero', 'parrillada', 'churrasco',
      'bbq', 'barbacoa', 'guisado', 'alitas', 'pechuga', 'filete', 'ternera', 'tacos'
    ],
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80', // Carnes a la parrilla premium
    subcategories: [
      {
        name: 'Pollo y Aves',
        keywords: ['pollo', 'alitas', 'pavo', 'pechuga', 'rostizado', 'asado'],
        image: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=800&q=80' // Pollo asado con papas
      },
      {
        name: 'Tacos al Pastor',
        keywords: ['taco', 'tacos', 'pastor', 'adobada'],
        image: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=800&q=80' // Tacos al pastor con piña
      },
      {
        name: 'Hamburguesa',
        keywords: ['hamburguesa', 'burger', 'hamburguesas'],
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80' // Hamburguesa gourmet doble con queso
      },
      {
        name: 'Cortes de Carne a la Parrilla',
        keywords: ['bistec', 'bife', 'asado', 'churrasco', 'corte', 'ribeye', 'picaña', 'parrillada', 'rib-eye'],
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80' // Costillitas y bistec a la parrilla BBQ
      },
      {
        name: 'Alitas y Costillas BBQ',
        keywords: ['alitas', 'costillas', 'bbq', 'barbacoa', 'costilla', 'alita'],
        image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=800&q=80' // Costillas de cerdo glaseadas a la barbacoa
      }
    ]
  },
  {
    name: 'Comida Rápida, Antojitos y Frituras',
    keywords: [
      'banderilla', 'banderillas', 'corndog', 'hotdog', 'hot dog', 'hamburguesa', 'papas fries',
      'salchicha', 'croqueta', 'nugget', 'dedos de queso', 'tequeno', 'empanada', 'fritura',
      'snack', 'aperitivo', 'aro de cebolla', 'papas', 'nachos', 'tacos', 'quesadilla', 'flauta', 'tostada',
      'enchiladas', 'chilaquiles', 'tamales', 'guacamole'
    ],
    image: 'https://images.unsplash.com/photo-1623653387945-2fd25214f8fc?auto=format&fit=crop&w=800&q=80', // Snacks fritos / Banderillas de queso
    subcategories: [
      {
        name: 'Papas Fritas',
        keywords: ['papas', 'fritas', 'french fries'],
        image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80' // Papas fritas crujientes doradas
      },
      {
        name: 'Nachos',
        keywords: ['nachos', 'nacho', 'queso fundido'],
        image: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?auto=format&fit=crop&w=800&q=80' // Nachos con chile y queso fundido
      },
      {
        name: 'Guacamole',
        keywords: ['guacamole', 'palta', 'aguacate dip'],
        image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80' // Molcajete con guacamole fresco
      },
      {
        name: 'Enchiladas',
        keywords: ['enchilada', 'enchiladas', 'suizas', 'potosinas'],
        image: 'https://images.unsplash.com/photo-1534372951866-155526d53d22?auto=format&fit=crop&w=800&q=80' // Enchiladas tradicionales
      },
      {
        name: 'Chilaquiles',
        keywords: ['chilaquiles', 'chilaquile'],
        image: 'https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?auto=format&fit=crop&w=800&q=80' // Chilaquiles verdes con crema
      },
      {
        name: 'Tamales',
        keywords: ['tamales', 'tamal', 'tamalito'],
        image: 'https://images.unsplash.com/photo-1593504049359-74330189a345?auto=format&fit=crop&w=800&q=80' // Tamales calientes envueltos en hoja
      },
      {
        name: 'Banderillas y Corn Dogs',
        keywords: ['banderilla', 'banderillas', 'corndog', 'dedos de queso'],
        image: 'https://images.unsplash.com/photo-1623653387945-2fd25214f8fc?auto=format&fit=crop&w=800&q=80' // Banderilla de queso mozzarella estirable
      },
      {
        name: 'Empanadas y Pastelitos',
        keywords: ['empanada', 'empanadas'],
        image: 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=800&q=80' // Empanadas crujientes
      }
    ]
  },
  {
    name: 'Desayunos y Brunch',
    keywords: [
      'desayuno', 'huevo', 'pan', 'tostada', 'waffle', 'cafe', 'panqueque', 'omelet', 'huevos',
      'chilaquiles', 'mermelada', 'bagel', 'croissant', 'croissants', 'desayunos', 'brunch', 'benedict'
    ],
    image: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80', // Mesa completa de desayuno/brunch
    subcategories: [
    {
      name: 'Huevos y Omelettes',
      keywords: ['huevo', 'huevos', 'omelet', 'omelette', 'estrellados', 'revueltos'],
      image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80' // Huevos Benedictinos gourmet
    },
    {
      name: 'Panqueques, Waffles y Crepas',
      keywords: ['panqueque', 'panqueques', 'waffle', 'waffles', 'crepa', 'crepas', 'pancakes', 'hotcakes'],
      image: 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=800&q=80' // Panqueques con jarabe de arce y fresas
    },
    {
      name: 'Croissant y Repostería Francesa',
      keywords: ['croissant', 'croissants', 'hojaldre', 'bagel'],
      image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80' // Croissants recién horneados dorados
    }
  ]
  },
{
  name: 'Tartas, Pasteles y Repostería Mayor',
    keywords: [
      'pie de queso', 'pay de queso', 'tarta de queso', 'cheesecake', 'pastel de queso', 'tarta de limon',
      'pastel', 'tarta', 'pie', 'pay', 'bizcocho', 'flan', 'pudin', 'muffin', 'cupcake', 'brownie', 'panque',
      'panetone', 'torta', 'budin', 'rosca', 'donas', 'crepa', 'crepas', 'waffle', 'waffles', 'tiramisu',
      'gelatina', 'mousse'
    ],
      image: 'https://images.unsplash.com/photo-1508737027454-e6454ef45afd?auto=format&fit=crop&w=800&q=80', // Rebanada de pastel de fresa y vainilla
        subcategories: [
          {
            name: 'Cheesecake',
            keywords: ['cheesecake', 'pie de queso', 'pay de queso', 'tarta de queso', 'pastel de queso'],
            image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80' // Cheesecake de frutos rojos premium
          },
          {
            name: 'Torta / Pastel de Chocolate',
            keywords: ['chocolate', 'brownie', 'brownies', 'fudge'],
            image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=800&q=80' // Tarta cremosa de chocolate oscuro
          },
          {
            name: 'Cupcake y Muffins',
            keywords: ['cupcake', 'muffin', 'cupcakes', 'muffins'],
            image: 'https://images.unsplash.com/photo-1576618148400-f54bed99fcfd?auto=format&fit=crop&w=800&q=80' // Cupcakes decorados con crema
          },
          {
            name: 'Pay / Tarta de Limón',
            keywords: ['tarta de limon', 'pay de limon', 'pie de limon'],
            image: 'https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=800&q=80' // Tarta de limón con merengue dorado
          },
          {
            name: 'Flan y Gelatinas',
            keywords: ['flan', 'quesillo', 'pudin', 'budin', 'gelatina', 'mousse', 'tiramisu'],
            image: 'https://images.unsplash.com/photo-1528975604071-b4daaf775a6a?auto=format&fit=crop&w=800&q=80' // Flan de vainilla con caramelo líquido
          }
        ]
},
{
  name: 'Galletas y Repostería Menor',
    keywords: [
      'galleta', 'cookie', 'postre', 'dulce', 'chocolate', 'merengue', 'limon', 'fresa',
      'helado', 'crema', 'azucar', 'dona', 'reposteria', 'macarons', 'paleta', 'bombom',
      'trufa', 'caramelo', 'gomitas', 'churros', 'churro', 'donas', 'donut'
    ],
      image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80', // Cookies con chispas de chocolate
        subcategories: [
          {
            name: 'Helados',
            keywords: ['helado', 'helados', 'nieve', 'sorbete', 'paleta'],
            image: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=800&q=80' // Bolas de helado variadas en tazón
          },
          {
            name: 'Donas y Churros',
            keywords: ['dona', 'donas', 'donut', 'donuts', 'churro', 'churros'],
            image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80' // Churros calientes con chocolate
          },
          {
            name: 'Cookies',
            keywords: ['galleta', 'galletas', 'cookie', 'cookies', 'macarons'],
            image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80' // Cookies saliendo del horno
          }
        ]
},
{
  name: 'Bebidas, Cócteles y Jugos',
    keywords: [
      'bebida', 'jugo', 'coctel', 'licuado', 'smoothie', 'malteada', 'limonada', 'te', 'refresco',
      'margarita', 'mojito', 'bebidas', 'clericot', 'cerveza', 'vino', 'soda', 'matcha'
    ],
      image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80', // Cóctel tropical y bebidas frías
        subcategories: [
          {
            name: 'Café y Té caliente',
            keywords: ['cafe', 'coffee', 'espresso', 'latte', 'capuccino', 'te', 'matcha'],
            image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80' // Taza de cappuccino con arte latte
          },
          {
            name: 'Jugos y Batidos',
            keywords: ['jugo', 'smoothie', 'licuado', 'batido', 'limonada', 'naranjada'],
            image: 'https://images.unsplash.com/photo-1553530979-7ee52a2670c4?auto=format&fit=crop&w=800&q=80' // Jugos verdes y de frutas tropicales
          }
        ]
}
];

/**
 * Obtener imagen de comida por defecto basada en análisis semántico con expresiones regulares
 * e inteligencia de límites de palabra (\b), plurales y precedencia de categorías.
 * 
 * @param {string} title Título de la receta
 * @param {string} description Descripción de la receta (opcional)
 * @returns {string} URL de la imagen de Unsplash óptima
 */
export function getDefaultRecipeImage(title, description) {
  const text = normalizeString(title + ' ' + (description || ''));

  // Helper para buscar con coincidencia inteligente de singular y plural
  function matchesKeyword(keyword, textToSearch) {
    let pluralPattern = keyword;
    // Patrón inteligente de plurales en español
    if (keyword.endsWith('n') || keyword.endsWith('l') || keyword.endsWith('r') || keyword.endsWith('d') || keyword.endsWith('z')) {
      pluralPattern = keyword + '(es)?';
    } else {
      pluralPattern = keyword + 's?';
    }
    const regex = new RegExp('\\b' + pluralPattern + '\\b', 'i');
    return regex.test(textToSearch);
  }

  for (const category of recipeCategories) {
    if (category.keywords.some(keyword => matchesKeyword(keyword, text))) {
      // Si la categoría principal coincide, buscar en las subcategorías para máxima especificidad
      if (category.subcategories) {
        for (const sub of category.subcategories) {
          if (sub.keywords.some(subKeyword => matchesKeyword(subKeyword, text))) {
            return sub.image; // Retorna la imagen de la subcategoría específica
          }
        }
      }
      return category.image; // Retorna la de la categoría principal
    }
  }

  // Fallback gourmet 100% neutro de ingredientes (mesa de madera con hierbas frescas, ajo y especias), completamente libre de carnes y dulces.
  return 'https://images.unsplash.com/photo-1490815248408-27b9c884a1d0?auto=format&fit=crop&w=800&q=80';
}

/**
 * =========================================================================
 * INSTRUCCIONES DE INTEGRACIÓN FUTURA:
 * =========================================================================
 * 
 * Para activar este catálogo expandido en su sitio web, siga estos pasos:
 * 
 * 1. Abra el archivo principal del servidor `server.js`.
 * 2. En la parte superior de `server.js` (donde están los 'import'), agregue la importación:
 *    
 *    import { getDefaultRecipeImage } from './recipeImagesConfig.js';
 * 
 * 3. Busque la función local llamada `function getDefaultRecipeImage(title, description)` 
 *    dentro de `server.js` (líneas ~80 a ~328) y coméntela o elimínela.
 * 
 * 4. Al reiniciar su servidor (ej: con `npm run dev`), las nuevas recetas creadas
 *    utilizarán automáticamente este módulo de categorización expandida.
 * 
 * 5. Si desea que las recetas que ya existen se re-evalúen con el nuevo catálogo,
 *    la migración automática integrada `migrateRecipeImages()` se encargará
 *    de escanear la base de datos y corregir las imágenes antiguas al iniciar.
 * =========================================================================
 */
