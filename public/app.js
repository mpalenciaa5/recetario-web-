// --- Lógica del Frontend de Sazón NoSQL ---

// Función para escapar caracteres HTML y prevenir ataques XSS
function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Estado de la aplicación en el cliente
let allRecipes = [];
let activeRecipeId = null;
let loggedInUser = localStorage.getItem('recipe-wall-user') || null;
let loggedInRole = localStorage.getItem('recipe-wall-role') || 'user';
let authMode = 'login'; // 'login' o 'register'
let editingRecipeId = null; // ID de la receta en edición (null si es nueva)

// Elementos del DOM
const recipeWall = document.getElementById('recipe-wall');
const ingredientSearchInput = document.getElementById('ingredient-search');
const difficultyFilterSelect = document.getElementById('difficulty-filter');
const categoryFilterSelect = document.getElementById('category-filter');

// Modales
const detailModal = document.getElementById('detail-modal');
const publishModal = document.getElementById('publish-modal');

// Botones de apertura/cierre
const openPublishModalBtn = document.getElementById('open-publish-modal-btn');
const closeDetailModalBtn = document.getElementById('close-detail-modal-btn');
const cancelPublishBtn = document.getElementById('cancel-publish-btn');

// Formularios
const publishRecipeForm = document.getElementById('publish-recipe-form');
const commentForm = document.getElementById('comment-form');

// --- Carga de Datos y Visualización ---

// Cargar recetas desde el backend (servidor Node.js + MongoDB)
async function fetchRecipes(ingredient = '') {
  try {
    let url = '/api/recipes';
    if (ingredient.trim() !== '') {
      url += `?ingredient=${encodeURIComponent(ingredient.trim())}`;
    }

    const response = await fetch(url);
    if (!response.ok) throw new Error('Error al obtener recetas del servidor');
    
    allRecipes = await response.json();
    renderRecipeWall(allRecipes);
  } catch (error) {
    console.error(error);
    recipeWall.innerHTML = `<div class="empty-state">Ocurrió un error al conectar con la base de datos de la nube. Por favor, asegúrese de que el servidor esté activo.</div>`;
  }
}

// Renderizar las tarjetas de recetas en el muro
function renderRecipeWall(recipes) {
  // Aplicar filtro secundario de dificultad y categoría de forma local para máxima velocidad
  const difficulty = difficultyFilterSelect.value;
  const category = categoryFilterSelect.value;
  let filtered = recipes;
  if (difficulty) {
    filtered = filtered.filter(r => r.difficulty === difficulty);
  }
  if (category) {
    filtered = filtered.filter(r => r.category === category);
  }

  if (filtered.length === 0) {
    recipeWall.innerHTML = `<div class="empty-state">No se encontraron recetas con los criterios de búsqueda actuales. ¡Anímese a compartir la primera!</div>`;
    return;
  }

  recipeWall.innerHTML = filtered.map((recipe, idx) => {
    // Calcular estrellas a partir del promedio NoSQL
    const ratingDisplay = recipe.ratingAverage > 0 
      ? `⭐ ${recipe.ratingAverage.toFixed(1)}` 
      : 'Nuevo';

    const cardTheme = 'theme-card-' + ((idx % 3) + 1);
    const displayCategory = recipe.category || 'otros';

    return `
      <div class="recipe-card ${cardTheme}" onclick="openRecipeDetail('${recipe._id}')">
        <div class="recipe-card-image">
          <img src="${recipe.image}" alt="${escapeHTML(recipe.title)}" onerror="this.src='https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80'" />
          <div style="position: absolute; top: 12px; right: 12px; display: flex; gap: 6px; z-index: 5; pointer-events: none;">
            <span class="recipe-card-badge" style="position: static; text-transform: capitalize;">${recipe.difficulty}</span>
            <span class="recipe-card-badge" style="position: static; background: var(--brand-secondary); text-transform: capitalize;">${displayCategory}</span>
          </div>
        </div>
        <div class="recipe-card-content">
          <h3 class="recipe-card-title">${escapeHTML(recipe.title)}</h3>
          <p class="recipe-card-desc">${escapeHTML(recipe.description)}</p>
          
          <!-- Perfil del Creador en la Tarjeta -->
          <div class="recipe-card-author">
            <div class="author-avatar">${escapeHTML(recipe.username ? recipe.username[0].toUpperCase() : 'A')}</div>
            <span>@${escapeHTML(recipe.username || 'Anónimo')}</span>
          </div>

          <div class="recipe-card-meta">
            <div class="recipe-card-meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
              <span>${recipe.prepTime + recipe.cookTime} min</span>
            </div>
            <div class="recipe-card-meta-item font-gold">
              <span>${ratingDisplay}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// --- Detalle de Recetas ---

// Abrir vista detallada de la receta
// Abrir vista detallada de la receta
async function openRecipeDetail(id) {
  try {
    const response = await fetch(`/api/recipes/${id}`);
    if (!response.ok) throw new Error('No se pudo obtener el detalle de la receta');
    
    const recipe = await response.json();
    activeRecipeId = recipe._id;

    // Rellenar datos en el modal de detalle
    document.getElementById('modal-detail-title').textContent = recipe.title;
    document.getElementById('modal-detail-desc').textContent = recipe.description;
    document.getElementById('modal-detail-difficulty').textContent = recipe.difficulty;
    
    // Rellenar categoría en el detalle
    const categoryBadge = document.getElementById('modal-detail-category');
    if (categoryBadge) {
      const catText = recipe.category || 'otros';
      categoryBadge.textContent = catText.charAt(0).toUpperCase() + catText.slice(1);
    }
    document.getElementById('modal-prep-time').textContent = `${recipe.prepTime} min`;
    document.getElementById('modal-cook-time').textContent = `${recipe.cookTime} min`;
    
    const ratingDisplay = recipe.ratingAverage > 0 
      ? `⭐ ${recipe.ratingAverage.toFixed(1)}` 
      : 'Sin calificaciones';
    document.getElementById('modal-rating-avg').textContent = ratingDisplay;

    // Mostrar el autor de la receta y su avatar de perfil
    const authorName = recipe.username || 'Anónimo';
    document.getElementById('modal-recipe-author').textContent = `@${authorName}`;
    document.getElementById('modal-recipe-author-text').textContent = `@${authorName}`;
    document.getElementById('modal-author-avatar').textContent = authorName[0].toUpperCase();

    // Mostrar el botón de editar si el usuario es el creador de la receta
    const editRecipeBtn = document.getElementById('edit-recipe-btn');
    if (loggedInUser && recipe.username === loggedInUser) {
      editRecipeBtn.style.display = 'flex';
      editRecipeBtn.onclick = () => {
        detailModal.style.display = 'none';
        openEditRecipeModal(recipe);
      };
    } else {
      editRecipeBtn.style.display = 'none';
    }

    // Mostrar siempre el botón de eliminar (autorizado por propietario o contraseña de admin)
    const deleteRecipeBtn = document.getElementById('delete-recipe-btn');
    deleteRecipeBtn.style.display = 'flex';
    deleteRecipeBtn.onclick = () => {
      deleteRecipe(recipe._id, recipe.title, recipe.username);
    };

    // Imagen de fondo de la cabecera
    const headerBg = document.getElementById('modal-header-bg');
    headerBg.style.backgroundImage = `url('${recipe.image}')`;

    // Renderizar ingredientes (con checklist interactiva)
    const ingredientsList = document.getElementById('modal-ingredients-list');
    ingredientsList.innerHTML = recipe.ingredients.map((ing, idx) => `
      <li onclick="toggleIngredientCheck(this)">
        <input type="checkbox" id="ing-${idx}" />
        <span>${escapeHTML(ing)}</span>
      </li>
    `).join('');

    // Renderizar instrucciones paso a paso
    const instructionsList = document.getElementById('modal-instructions-list');
    instructionsList.innerHTML = recipe.instructions.map(step => `
      <li>${escapeHTML(step)}</li>
    `).join('');

    // Limpiar el formulario de comentarios
    commentForm.reset();
    
    // Gestionar nombre de usuario según estado de sesión
    const usernameInput = document.getElementById('comment-username');
    if (loggedInUser) {
      usernameInput.value = loggedInUser;
      usernameInput.disabled = true;
    } else {
      usernameInput.value = '';
      usernameInput.disabled = false;
    }

    // Cargar y renderizar comentarios
    fetchAndRenderComments(activeRecipeId);

    // Mostrar el modal de detalle
    detailModal.style.display = 'flex';
  } catch (error) {
    console.error(error);
    alert('Error al cargar los detalles de la receta.');
  }
}

// Abrir el modal de creación en modo edición, pre-llenando los datos actuales
function openEditRecipeModal(recipe) {
  editingRecipeId = recipe._id;

  // Cambiar textos del modal a modo Edición
  document.querySelector('#publish-modal .publish-title').textContent = 'Editar Receta';
  document.querySelector('#publish-recipe-form button[type="submit"] span').textContent = 'Guardar Cambios';

  // Pre-llenar campos del formulario
  document.getElementById('new-recipe-title').value = recipe.title;
  document.getElementById('new-recipe-desc').value = recipe.description;
  document.getElementById('new-recipe-image').value = recipe.image.includes('unsplash.com') ? '' : recipe.image;
  document.getElementById('new-recipe-prep').value = recipe.prepTime;
  document.getElementById('new-recipe-cook').value = recipe.cookTime;
  document.getElementById('new-recipe-difficulty').value = recipe.difficulty;
  document.getElementById('new-recipe-category').value = recipe.category || 'otros';
  document.getElementById('new-recipe-ingredients').value = recipe.ingredients.join('\n');
  document.getElementById('new-recipe-instructions').value = recipe.instructions.join('\n');

  // Mostrar el modal
  publishModal.style.display = 'flex';
}

// Eliminar una receta de forma permanente (con confirmación o contraseña de admin)
async function deleteRecipe(id, title, recipeAuthor) {
  let headers = {
    'Content-Type': 'application/json'
  };

  // Verificar si el usuario actual es el propietario de la receta
  const isOwner = loggedInUser && recipeAuthor === loggedInUser;

  if (isOwner) {
    // Caso A: Confirmación estándar para el creador de la receta
    const confirmDelete = confirm(`¿Está seguro de que desea eliminar su receta "${title}"? Esta acción no se puede deshacer y borrará todos sus comentarios.`);
    if (!confirmDelete) return;
    
    headers['x-username'] = loggedInUser;
  } else {
    // Caso B: Solicitar la contraseña de administrador para recetas ajenas
    const adminPassword = prompt(`Esta receta pertenece a @${recipeAuthor || 'Anónimo'}. Ingrese la contraseña de administrador para poder eliminarla:`);
    
    // Si el usuario cancela o deja la contraseña vacía, cancelar la operación
    if (adminPassword === null) return; // Cancelado por el usuario
    if (adminPassword.trim() === '') {
      alert('Debe ingresar una contraseña de administrador para realizar esta acción.');
      return;
    }

    headers['x-admin-password'] = adminPassword.trim();
  }

  try {
    const response = await fetch(`/api/recipes/${id}`, {
      method: 'DELETE',
      headers: headers
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Error al eliminar la receta del servidor.');
    }

    // Ocultar el modal de detalle ya que la receta ya no existe
    detailModal.style.display = 'none';
    activeRecipeId = null;

    // Recargar el muro de recetas para reflejar el borrado
    fetchRecipes(ingredientSearchInput.value);

    alert('La receta ha sido eliminada correctamente.');
  } catch (error) {
    console.error(error);
    alert(`No se pudo eliminar la receta: ${error.message}`);
  }
}

// Alternar el estado tachado de los ingredientes
window.toggleIngredientCheck = function(liElement) {
  liElement.classList.toggle('checked');
  const checkbox = liElement.querySelector('input[type="checkbox"]');
  if (checkbox) {
    checkbox.checked = liElement.classList.contains('checked');
  }
};

// Cargar y mostrar los comentarios de una receta
async function fetchAndRenderComments(recipeId) {
  const commentsContainer = document.getElementById('modal-comments-container');
  commentsContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted);">Cargando comentarios...</div>';

  try {
    const response = await fetch(`/api/recipes/${recipeId}/comments`);
    if (!response.ok) throw new Error('Error al cargar comentarios');
    
    const comments = await response.json();
    
    if (comments.length === 0) {
      commentsContainer.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 16px;">¡Sé el primero en calificar y comentar este platillo!</div>';
      return;
    }

    commentsContainer.innerHTML = comments.map(comment => {
      const stars = '★'.repeat(comment.rating) + '☆'.repeat(5 - comment.rating);
      const date = new Date(comment.createdAt).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      return `
        <div class="comment-card">
          <div class="comment-header">
            <span class="comment-username">@${escapeHTML(comment.username)}</span>
            <span class="comment-stars">${stars}</span>
          </div>
          <p class="comment-text">${escapeHTML(comment.comment)}</p>
          <div class="comment-date">${date}</div>
        </div>
      `;
    }).join('');
  } catch (error) {
    console.error(error);
    commentsContainer.innerHTML = '<div style="color: red; text-align: center;">Error al cargar las opiniones.</div>';
  }
}

// --- Guardado y Publicación ---

// Publicar o editar una receta
publishRecipeForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!loggedInUser) {
    alert('Debe iniciar sesión para publicar o editar una receta.');
    openAuthModal();
    return;
  }

  const title = document.getElementById('new-recipe-title').value;
  const description = document.getElementById('new-recipe-desc').value;
  const image = document.getElementById('new-recipe-image').value;
  const prepTime = document.getElementById('new-recipe-prep').value;
  const cookTime = document.getElementById('new-recipe-cook').value;
  const difficulty = document.getElementById('new-recipe-difficulty').value;
  const category = document.getElementById('new-recipe-category').value;
  
  // Dividir por líneas para crear los arreglos flexibles NoSQL
  const ingredientsText = document.getElementById('new-recipe-ingredients').value;
  const instructionsText = document.getElementById('new-recipe-instructions').value;

  const ingredients = ingredientsText.split('\n').map(line => line.trim()).filter(line => line !== '');
  const instructions = instructionsText.split('\n').map(line => line.trim()).filter(line => line !== '');

  const recipeData = {
    title,
    description,
    image: image.trim() !== '' ? image : undefined,
    prepTime: Number(prepTime),
    cookTime: Number(cookTime),
    difficulty,
    category,
    ingredients,
    instructions,
    username: loggedInUser // Enviamos el autor de la receta
  };

  const endpoint = editingRecipeId ? `/api/recipes/${editingRecipeId}` : '/api/recipes';
  const method = editingRecipeId ? 'PUT' : 'POST';

  try {
    const response = await fetch(endpoint, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipeData)
    });

    if (!response.ok) {
      const errorResult = await response.json();
      throw new Error(errorResult.message || 'Error al guardar la receta en la nube');
    }
    
    closePublishModal();
    
    // Recargar el muro para mostrar los cambios
    fetchRecipes(ingredientSearchInput.value);
    
    alert(editingRecipeId ? 'Receta editada correctamente.' : 'Receta publicada correctamente.');
  } catch (error) {
    console.error(error);
    alert(`Error al procesar la receta: ${error.message}`);
  }
});

// Cerrar y resetear modal de publicación/edición de recetas
function closePublishModal() {
  publishRecipeForm.reset();
  publishModal.style.display = 'none';
  editingRecipeId = null;
  
  // Restaurar textos originales
  document.querySelector('#publish-modal .publish-title').textContent = 'Publicar Nueva Receta en el Muro';
  document.querySelector('#publish-recipe-form button[type="submit"] span').textContent = 'Publicar en el Muro';
}

// Comentar y calificar una receta
commentForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!activeRecipeId) return;

  // Si está logueado, usar el usuario de sesión (aunque esté deshabilitado en el HTML)
  const username = loggedInUser || document.getElementById('comment-username').value.trim();
  const commentText = document.getElementById('comment-text').value.trim();
  
  // Obtener valor de la estrella seleccionada
  const ratingInput = document.querySelector('input[name="rating"]:checked');
  if (!ratingInput) {
    alert('Por favor elija una calificación con estrellas.');
    return;
  }
  const rating = ratingInput.value;

  const newComment = {
    username,
    comment: commentText,
    rating: Number(rating)
  };

  try {
    const response = await fetch(`/api/recipes/${activeRecipeId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newComment)
    });

    if (!response.ok) throw new Error('Error al guardar el comentario');
    
    const result = await response.json();
    
    // Resetear formulario
    commentForm.reset();
    
    // Volver a cargar comentarios del modal
    fetchAndRenderComments(activeRecipeId);
    
    // Actualizar promedio de estrellas visible en el modal
    document.getElementById('modal-rating-avg').textContent = `⭐ ${result.ratingAverage.toFixed(1)}`;
    
    // Recargar el muro de atrás para refrescar las valoraciones
    fetchRecipes(ingredientSearchInput.value);
  } catch (error) {
    console.error(error);
    alert('Error al enviar su opinión. Verifique el servidor.');
  }
});

// --- Manejo del Tema Claro / Oscuro ---
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const themeIcon = document.getElementById('theme-icon');

// Inicializar tema guardado
let savedTheme = localStorage.getItem('recipe-wall-theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
updateThemeIcon(savedTheme);

themeToggleBtn.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('recipe-wall-theme', newTheme);
  updateThemeIcon(newTheme);
});

function updateThemeIcon(theme) {
  if (theme === 'dark') {
    // Mostrar Sol (icono para cambiar a claro)
    themeIcon.innerHTML = `
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    `;
  } else {
    // Mostrar Luna (icono para cambiar a oscuro)
    themeIcon.innerHTML = `
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    `;
  }
}

// --- Eventos de Apertura y Cierre de Modales ---

// Modal de publicación (requiere inicio de sesión)
openPublishModalBtn.addEventListener('click', () => {
  if (!loggedInUser) {
    openAuthModal();
    showAuthAlert('Por favor, inicie sesión o cree una cuenta para compartir su receta.', 'error');
    return;
  }
  publishModal.style.display = 'flex';
});

cancelPublishBtn.addEventListener('click', () => {
  closePublishModal();
});

// Modal de detalle
closeDetailModalBtn.addEventListener('click', () => {
  detailModal.style.display = 'none';
  activeRecipeId = null;
});

// Cerrar modales haciendo click fuera del contenido
window.addEventListener('click', (e) => {
  if (e.target === detailModal) {
    detailModal.style.display = 'none';
    activeRecipeId = null;
  }
  if (e.target === publishModal) {
    closePublishModal();
  }
});

// --- Buscador en Tiempo Real y Filtros ---

// Escuchar cambios en el input de búsqueda de ingredientes (tiempo real)
let searchTimeout = null;
ingredientSearchInput.addEventListener('input', (e) => {
  // Debounce para evitar sobrecargar el servidor MongoDB con peticiones en cada tecla
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    fetchRecipes(e.target.value);
  }, 300);
});

// Escuchar cambios en el filtro de dificultad
difficultyFilterSelect.addEventListener('change', () => {
  renderRecipeWall(allRecipes);
});
 
// Escuchar cambios en el filtro de categoría
categoryFilterSelect.addEventListener('change', () => {
  renderRecipeWall(allRecipes);
});

// --- CONTROL DE AUTENTICACIÓN (LOGIN / REGISTRO) ---

// Elementos DOM de Auth
const authModal = document.getElementById('auth-modal');
const openAuthModalBtn = document.getElementById('open-auth-modal-btn');
const closeAuthModalBtn = document.getElementById('close-auth-modal-btn');
const authForm = document.getElementById('auth-form');
const authUsernameInput = document.getElementById('auth-username');
const authPasswordInput = document.getElementById('auth-password');
const authMessage = document.getElementById('auth-message');
const authStatusContainer = document.getElementById('auth-status-container');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const authModalTitle = document.getElementById('auth-modal-title');

// Nuevos elementos para reforzamiento de seguridad
const confirmPasswordGroup = document.getElementById('confirm-password-group');
const authConfirmPasswordInput = document.getElementById('auth-confirm-password');
const emailGroup = document.getElementById('email-group');
const authEmailInput = document.getElementById('auth-email');
const passwordRequirements = document.getElementById('password-requirements');
const reqLength = document.getElementById('req-length');
const reqCase = document.getElementById('req-case');
const reqNumber = document.getElementById('req-number');
const reqMatch = document.getElementById('req-match');

// Actualizar la interfaz con el estado de la sesión
function updateAuthUI() {
  if (loggedInUser) {
    authStatusContainer.innerHTML = `
      <div class="auth-user-info">
        <span>Hola,</span>
        <span class="auth-user-name">@${escapeHTML(loggedInUser)}</span>
      </div>
      <button class="btn btn-secondary" onclick="logout()" style="padding: 8px 16px;">
        <span>Cerrar Sesión</span>
      </button>
    `;
  } else {
    authStatusContainer.innerHTML = `
      <button class="btn btn-secondary" id="open-auth-modal-btn">
        <span>Iniciar Sesión</span>
      </button>
    `;
    // Volver a vincular el evento ya que el botón se recrea
    document.getElementById('open-auth-modal-btn').addEventListener('click', () => {
      openAuthModal();
    });
  }
}

// Cerrar sesión
window.logout = function() {
  localStorage.removeItem('recipe-wall-user');
  localStorage.removeItem('recipe-wall-role');
  loggedInUser = null;
  loggedInRole = 'user';
  updateAuthUI();
  // Recargar el muro para refrescar vistas
  fetchRecipes(ingredientSearchInput.value);
  alert('Sesión cerrada correctamente.');
};

// Abrir modal de autenticación
function openAuthModal() {
  switchAuthMode('login');
  authForm.reset();
  authMessage.style.display = 'none';
  authModal.style.display = 'flex';
}

// Alternar entre pestañas de Login y Registro
function switchAuthMode(mode) {
  authMode = mode;
  authMessage.style.display = 'none';
  authForm.reset();
  
  if (mode === 'login') {
    tabLogin.classList.add('active');
    tabLogin.style.borderBottom = '2px solid var(--brand-primary)';
    tabLogin.style.color = 'var(--text-primary)';
    
    tabRegister.classList.remove('active');
    tabRegister.style.borderBottom = '2px solid transparent';
    tabRegister.style.color = 'var(--text-muted)';
    
    authModalTitle.textContent = 'Iniciar Sesión';
    authSubmitBtn.innerHTML = '<span>Ingresar a mi Cuenta</span>';
    
    // Ocultar confirmación y requisitos
    confirmPasswordGroup.style.display = 'none';
    authConfirmPasswordInput.removeAttribute('required');
    emailGroup.style.display = 'none';
    authEmailInput.removeAttribute('required');
    passwordRequirements.style.display = 'none';
  } else {
    tabRegister.classList.add('active');
    tabRegister.style.borderBottom = '2px solid var(--brand-primary)';
    tabRegister.style.color = 'var(--text-primary)';
    
    tabLogin.classList.remove('active');
    tabLogin.style.borderBottom = '2px solid transparent';
    tabLogin.style.color = 'var(--text-muted)';
    
    authModalTitle.textContent = 'Crear Cuenta Nueva';
    authSubmitBtn.innerHTML = '<span>Registrarse y Entrar</span>';
    
    // Mostrar confirmación y requisitos
    confirmPasswordGroup.style.display = 'block';
    authConfirmPasswordInput.setAttribute('required', 'true');
    emailGroup.style.display = 'block';
    authEmailInput.setAttribute('required', 'true');
    passwordRequirements.style.display = 'block';
    
    // Validar inicialmente para mostrar el estado en rojo/gris
    validatePasswordRealTime();
  }
}

// Validar contraseña en tiempo real
function validatePasswordRealTime() {
  const password = authPasswordInput.value;
  const confirmPassword = authConfirmPasswordInput.value;

  // Criterio 1: Longitud >= 8
  const hasMinLength = password.length >= 8;
  updateRequirementUI(reqLength, hasMinLength);

  // Criterio 2: Mayúscula y minúscula
  const hasCase = /[A-Z]/.test(password) && /[a-z]/.test(password);
  updateRequirementUI(reqCase, hasCase);

  // Criterio 3: Al menos un número
  const hasNumber = /[0-9]/.test(password);
  updateRequirementUI(reqNumber, hasNumber);

  // Criterio 4: Coinciden (solo si no está vacío y estamos en registro)
  const matches = password === confirmPassword && confirmPassword.length > 0;
  updateRequirementUI(reqMatch, matches);

  // Retorna si todo es válido
  return hasMinLength && hasCase && hasNumber && (authMode === 'login' || (password === confirmPassword && matches));
}

function updateRequirementUI(element, isValid) {
  if (isValid) {
    element.classList.remove('invalid');
    element.classList.add('valid');
    element.querySelector('.status-icon').textContent = '✓';
  } else {
    element.classList.remove('valid');
    element.classList.add('invalid');
    element.querySelector('.status-icon').textContent = '○';
  }
}

// Vincular eventos de escritura en tiempo real
authPasswordInput.addEventListener('input', validatePasswordRealTime);
authConfirmPasswordInput.addEventListener('input', validatePasswordRealTime);

// Eventos de pestañas
tabLogin.addEventListener('click', () => switchAuthMode('login'));
tabRegister.addEventListener('click', () => switchAuthMode('register'));

// Cerrar modal de auth
closeAuthModalBtn.addEventListener('click', () => {
  authModal.style.display = 'none';
});

// Cerrar modal al hacer click fuera
window.addEventListener('click', (e) => {
  if (e.target === authModal) {
    authModal.style.display = 'none';
  }
});

// Procesar Registro / Login
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = authUsernameInput.value.trim();
  const password = authPasswordInput.value;
  
  authMessage.style.display = 'none';
  
  // Validar nombre de usuario (formato y longitud)
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  if (!usernameRegex.test(username)) {
    showAuthAlert('El nombre de usuario debe tener entre 3 y 20 caracteres y contener solo letras, números y guiones bajos.', 'error');
    return;
  }
  
  // Si estamos en modo registro, validar contraseñas y correo
  if (authMode === 'register') {
    const isPasswordSecure = validatePasswordRealTime();
    if (!isPasswordSecure) {
      showAuthAlert('Por favor, cumpla con todos los requisitos de seguridad de la contraseña.', 'error');
      return;
    }

    // Validar formato de Gmail
    const email = authEmailInput.value.trim();
    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
    if (!gmailRegex.test(email)) {
      showAuthAlert('Por favor, ingrese un correo de Gmail válido (debe terminar en @gmail.com).', 'error');
      return;
    }
  }
  
  const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
  
  // Preparar el cuerpo de la petición
  const payload = { username, password };
  if (authMode === 'register') {
    payload.email = authEmailInput.value.trim();
  }
  
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const result = await response.json();
    
    if (!response.ok) {
      showAuthAlert(result.message || 'Ocurrió un error.', 'error');
      return;
    }
    
    if (authMode === 'login') {
      // Guardar sesión de forma local
      localStorage.setItem('recipe-wall-user', result.username);
      localStorage.setItem('recipe-wall-role', result.role || 'user');
      loggedInUser = result.username;
      loggedInRole = result.role || 'user';
      updateAuthUI();
      
      showAuthAlert('¡Inicio de sesión exitoso!', 'success');
      
      setTimeout(() => {
        authModal.style.display = 'none';
      }, 1000);
    } else {
      // Registro exitoso -> Auto-login para máxima comodidad de usuario
      showAuthAlert('Cuenta creada. Iniciando sesión...', 'success');
      
      // Ejecutar login automático
      const loginResponse = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      
      const loginResult = await loginResponse.json();
      
      if (loginResponse.ok) {
        localStorage.setItem('recipe-wall-user', loginResult.username);
        localStorage.setItem('recipe-wall-role', loginResult.role || 'user');
        loggedInUser = loginResult.username;
        loggedInRole = loginResult.role || 'user';
        updateAuthUI();
        setTimeout(() => {
          authModal.style.display = 'none';
        }, 1200);
      } else {
        // Si por alguna razón falla el auto-login, cambiar a pestaña de login
        setTimeout(() => {
          switchAuthMode('login');
          showAuthAlert('Cuenta creada con éxito. Por favor ingrese sus credenciales.', 'success');
        }, 1200);
      }
    }
  } catch (error) {
    console.error(error);
    showAuthAlert('Error al conectar con el servidor.', 'error');
  }
});

// Mostrar mensaje de alerta de auth
function showAuthAlert(message, type) {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`;
  authMessage.style.display = 'block';
}

// --- Inicio de la Aplicación ---
updateAuthUI();
fetchRecipes();
