// ═══════════════════════════════════════════════════════════════════════
//  SISTEMA ADMINISTRATIVO GLOBAL — EL JARDÍN DE CARLA LORENA
//  Interactividad completa, modales elegantes, CRUD reactivo y feedback tierno
// ═══════════════════════════════════════════════════════════════════════

export function initializeAdminSystem() {
    const adminScreen = document.querySelector('[data-screen="admin"]');
    if (!adminScreen) return;

    const csrfToken = () => document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    // ── Notificaciones Toast Dulces ──
    function notify(message, isError = false) {
        let toastEl = document.getElementById('admin-toast');
        if (!toastEl) {
            toastEl = document.createElement('div');
            toastEl.id = 'admin-toast';
            toastEl.className = 'admin-toast';
            document.body.appendChild(toastEl);
        }
        toastEl.textContent = message;
        toastEl.className = `admin-toast show ${isError ? 'is-error' : 'is-success'}`;
        if (window.showAlert) window.showAlert({ title: isError ? 'Atención' : '¡Listo!', message, type: isError ? 'error' : 'success' });
        clearTimeout(toastEl._timer);
        toastEl._timer = setTimeout(() => {
            toastEl.className = 'admin-toast';
        }, 4000);
    }

    // ── Contenedor de Modales ──
    const modalContainer = document.getElementById('admin-modal-container');
    const modalTitle = document.getElementById('admin-modal-title');
    const modalBody = document.getElementById('admin-modal-body');
    const modalCloseBtn = document.getElementById('admin-modal-close');

    function openModal(title, contentHtml) {
        if (!modalContainer) return;
        modalTitle.textContent = title;
        modalBody.innerHTML = contentHtml;
        modalContainer.hidden = false;
        modalContainer.classList.add('is-open');
    }

    function closeModal() {
        if (!modalContainer) return;
        modalContainer.hidden = true;
        modalContainer.classList.remove('is-open');
        modalBody.innerHTML = '';
    }

    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
    modalContainer?.addEventListener('click', (e) => {
        if (e.target === modalContainer || e.target.hasAttribute('data-modal-backdrop')) closeModal();
    });

    // ── Helper para peticiones Fetch JSON ──
    async function apiRequest(url, method = 'GET', body = null) {
        const headers = {
            'X-CSRF-TOKEN': csrfToken(),
            'Accept': 'application/json'
        };
        const options = { method, headers };

        if (body) {
            if (body instanceof FormData) {
                options.body = body;
            } else {
                headers['Content-Type'] = 'application/json';
                options.body = JSON.stringify(body);
            }
        }

        try {
            const res = await fetch(url, options);
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const errorMsg = data.message || (data.errors ? Object.values(data.errors).flat().join(' ') : 'Error en la operación');
                throw new Error(errorMsg);
            }
            return data;
        } catch (err) {
            notify(`✕ ${err.message}`, true);
            throw err;
        }
    }

    // ── 1. USUARIOS ──
    async function loadUsers(page = 1) {
        const tbody = document.querySelector('#admin-users-table tbody');
        const pagination = document.getElementById('admin-users-pagination');
        if (!tbody) return;
        tbody.innerHTML = `<tr><td colspan="6" class="admin-table-loading">Cargando miembros con cariño… 🌸</td></tr>`;

        try {
            const data = await apiRequest(`/admin/users?page=${page}`);
            const users = data.users?.data || [];
            if (users.length === 0) {
                tbody.innerHTML = `<tr><td colspan="6" class="admin-table-empty">No hay miembros registrados aún.</td></tr>`;
                return;
            }

            tbody.innerHTML = users.map(user => `
                <tr>
                    <td><strong>#${user.id}</strong></td>
                    <td><strong>${escapeHtml(user.name)}</strong></td>
                    <td>${escapeHtml(user.email)}</td>
                    <td>
                        <button class="ap-badge-toggle ${user.is_admin ? 'is-active' : ''}" data-toggle-admin="${user.id}" title="${user.is_admin ? 'Quitar privilegios' : 'Hacer administrador'}">
                            ${user.is_admin ? '👑 Administrador' : '✦ Miembro'}
                        </button>
                    </td>
                    <td>${new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                        <div class="table-actions">
                            <button class="ap-action-btn edit" data-edit-user='${JSON.stringify(user)}' title="Editar usuario">✏️</button>
                            ${user.id !== 1 ? `<button class="ap-action-btn delete" data-delete-user="${user.id}" title="Eliminar usuario">🗑️</button>` : ''}
                        </div>
                    </td>
                </tr>
            `).join('');

            renderPagination(pagination, data.users, loadUsers);
            attachUserEvents();
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="6" class="admin-table-empty">Error al cargar usuarios.</td></tr>`;
        }
    }

    function attachUserEvents() {
        document.querySelectorAll('[data-toggle-admin]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.toggleAdmin;
                try {
                    await apiRequest(`/admin/users/${id}/toggle-admin`, 'POST');
                    notify('Rol de usuario actualizado con éxito 🌸');
                    loadUsers();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-delete-user]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.deleteUser;
                if (!await window.showConfirm({ title: '¿Eliminar usuario?', message: '¿Segura que deseas eliminar este usuario del jardín?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
                try {
                    await apiRequest(`/admin/users/${id}`, 'DELETE');
                    notify('Usuario eliminado del jardín');
                    loadUsers();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-edit-user]').forEach(btn => {
            btn.onclick = () => {
                const user = JSON.parse(btn.dataset.editUser);
                openUserModal(user);
            };
        });
    }

    function openUserModal(user = null) {
        const isEdit = Boolean(user);
        const title = isEdit ? 'Editar Usuario del Jardín' : 'Nuevo Miembro del Jardín';
        const html = `
            <form id="admin-user-modal-form" class="ap-form">
                <div class="ap-field">
                    <label class="ap-label">Nombre Completo</label>
                    <input class="ap-input" type="text" name="name" required value="${isEdit ? escapeHtml(user.name) : ''}" placeholder="Ej. Carla Lorena">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Correo Electrónico</label>
                    <input class="ap-input" type="email" name="email" required value="${isEdit ? escapeHtml(user.email) : ''}" placeholder="ejemplo@jardindecarla.com">
                </div>
                <div class="ap-field">
                    <label class="ap-label">${isEdit ? 'Nueva Contraseña (dejar en blanco para conservar)' : 'Contraseña'}</label>
                    <input class="ap-input" type="password" name="password" ${isEdit ? '' : 'required'} minlength="8" placeholder="Mínimo 8 caracteres">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Confirmar Contraseña</label>
                    <input class="ap-input" type="password" name="password_confirmation" ${isEdit ? '' : 'required'} minlength="8" placeholder="Repite la contraseña">
                </div>
                <div class="ap-actions">
                    <button class="ap-btn-primary" type="submit">${isEdit ? '💾 Guardar Cambios' : '🌸 Crear Miembro'}</button>
                    <button class="ap-btn-outline" type="button" data-modal-close>Cancelar</button>
                </div>
            </form>
        `;
        openModal(title, html);

        const form = document.getElementById('admin-user-modal-form');
        form.querySelector('[data-modal-close]').onclick = closeModal;
        form.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            if (isEdit && !payload.password) {
                delete payload.password;
                delete payload.password_confirmation;
            }

            try {
                if (isEdit) {
                    await apiRequest(`/admin/users/${user.id}`, 'PUT', payload);
                    notify('Usuario actualizado con éxito 🌸');
                } else {
                    await apiRequest('/admin/users', 'POST', payload);
                    notify('Nuevo usuario añadido al jardín 🌸');
                }
                closeModal();
                loadUsers();
            } catch (_) {}
        };
    }

    // ── 2. PERFIL PÚBLICO ──
    async function loadProfile() {
        try {
            const data = await apiRequest('/admin/profile');
            const profile = data.profile;
            if (!profile) return;

            const form = document.getElementById('admin-profile-form');
            if (!form) return;

            form.profession.value = profile.profession || '';
            form.biography.value = profile.biography || '';
            form.education.value = profile.education || '';
            form.experience.value = profile.experience || '';
            form.achievements.value = profile.achievements || '';
            form.interests.value = profile.interests || '';
            form.additional_info.value = profile.additional_info || '';

            const preview = document.getElementById('admin-profile-photo-preview');
            const deletePhotoBtn = document.getElementById('admin-profile-delete-photo');
            if (profile.featured_photo_path && preview) {
                preview.innerHTML = `<img src="/storage/${profile.featured_photo_path}" alt="Foto de Carla" style="max-height: 180px; border-radius: 12px; box-shadow: 0 4px 14px rgba(0,0,0,0.1);">`;
                preview.hidden = false;
                if (deletePhotoBtn) deletePhotoBtn.hidden = false;
            } else if (preview) {
                preview.hidden = true;
                if (deletePhotoBtn) deletePhotoBtn.hidden = true;
            }

            const publishBtn = document.getElementById('admin-profile-publish');
            const unpublishBtn = document.getElementById('admin-profile-unpublish');
            if (publishBtn && unpublishBtn) {
                const isPublished = profile.status === 'published';
                publishBtn.hidden = isPublished;
                unpublishBtn.hidden = !isPublished;
            }
        } catch (_) {}
    }

    const profileForm = document.getElementById('admin-profile-form');
    if (profileForm) {
        profileForm.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(profileForm);
            const payload = {
                profession: formData.get('profession'),
                biography: formData.get('biography'),
                education: formData.get('education'),
                experience: formData.get('experience'),
                achievements: formData.get('achievements'),
                interests: formData.get('interests'),
                additional_info: formData.get('additional_info')
            };

            try {
                await apiRequest('/admin/profile', 'PUT', payload);

                // Si seleccionó foto, subirla
                const photoInput = document.getElementById('admin-profile-photo');
                if (photoInput && photoInput.files.length > 0) {
                    const photoData = new FormData();
                    photoData.append('featured_photo', photoInput.files[0]);
                    await apiRequest('/admin/profile/photo', 'POST', photoData);
                }

                notify('Perfil de Carla Lorena guardado con cariño 🌸');
                loadProfile();
            } catch (_) {}
        };

        document.getElementById('admin-profile-publish')?.addEventListener('click', async () => {
            try {
                await apiRequest('/admin/profile/publish', 'POST');
                notify('✦ Perfil publicado para todo el jardín');
                loadProfile();
            } catch (_) {}
        });

        document.getElementById('admin-profile-unpublish')?.addEventListener('click', async () => {
            try {
                await apiRequest('/admin/profile/unpublish', 'POST');
                notify('Perfil puesto en borrador');
                loadProfile();
            } catch (_) {}
        });

        document.getElementById('admin-profile-delete-photo')?.addEventListener('click', async () => {
            if (!await window.showConfirm({ title: '¿Quitar fotografía?', message: '¿Deseas quitar la fotografía destacada?', confirmText: 'Quitar', type: 'danger' })) return;
            try {
                await apiRequest('/admin/profile/photo', 'DELETE');
                notify('Fotografía retirada');
                loadProfile();
            } catch (_) {}
        });
    }

    // ── 3. PUBLICACIONES & DIARIO ──
    async function loadPosts(page = 1) {
        const tbody = document.querySelector('#admin-posts-table tbody');
        const pagination = document.getElementById('admin-posts-pagination');
        if (!tbody) return;

        const kind = document.getElementById('admin-posts-kind')?.value || '';
        const status = document.getElementById('admin-posts-status')?.value || '';
        const search = document.getElementById('admin-posts-search')?.value || '';

        tbody.innerHTML = `<tr><td colspan="7" class="admin-table-loading">Buscando publicaciones… ✍️</td></tr>`;

        try {
            const url = `/admin/posts?page=${page}&kind=${encodeURIComponent(kind)}&status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`;
            const data = await apiRequest(url);
            const posts = data.posts?.data || [];

            if (posts.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" class="admin-table-empty">No hay publicaciones encontradas.</td></tr>`;
                return;
            }

            tbody.innerHTML = posts.map(post => `
                <tr>
                    <td><strong>#${post.id}</strong></td>
                    <td><span class="ap-badge-kind ${post.kind}">${post.kind === 'diary' ? '📔 Diario' : '📝 Blog'}</span></td>
                    <td><strong>${escapeHtml(post.title)}</strong></td>
                    <td>${escapeHtml(post.category || 'General')}</td>
                    <td>
                        <button class="ap-badge-toggle ${post.status === 'published' ? 'is-active' : ''}" data-toggle-post="${post.id}" data-current-status="${post.status}">
                            ${post.status === 'published' ? '✦ Publicado' : '✏️ Borrador'}
                        </button>
                    </td>
                    <td>${new Date(post.created_at).toLocaleDateString()}</td>
                    <td>
                        <div class="table-actions">
                            <button class="ap-action-btn edit" data-edit-post='${JSON.stringify(post)}' title="Editar">✏️</button>
                            <button class="ap-action-btn delete" data-delete-post="${post.id}" title="Eliminar">🗑️</button>
                        </div>
                    </td>
                </tr>
            `).join('');

            renderPagination(pagination, data.posts, loadPosts);
            attachPostEvents();
        } catch (_) {
            tbody.innerHTML = `<tr><td colspan="7" class="admin-table-empty">Error al cargar publicaciones.</td></tr>`;
        }
    }

    function attachPostEvents() {
        document.querySelectorAll('[data-toggle-post]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.togglePost;
                const currentStatus = btn.dataset.currentStatus;
                const endpoint = currentStatus === 'published' ? `/admin/posts/${id}/unpublish` : `/admin/posts/${id}/publish`;
                try {
                    await apiRequest(endpoint, 'POST');
                    notify('Estado de la publicación actualizado 🌸');
                    loadPosts();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-delete-post]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.deletePost;
                if (!await window.showConfirm({ title: '¿Eliminar publicación?', message: '¿Segura que deseas eliminar esta publicación?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
                try {
                    await apiRequest(`/admin/posts/${id}`, 'DELETE');
                    notify('Publicación eliminada');
                    loadPosts();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-edit-post]').forEach(btn => {
            btn.onclick = () => {
                const post = JSON.parse(btn.dataset.editPost);
                openPostModal(post);
            };
        });
    }

    function openPostModal(post = null) {
        const isEdit = Boolean(post);
        const title = isEdit ? 'Editar Publicación' : 'Nueva Publicación o Entrada de Diario';
        const html = `
            <form id="admin-post-modal-form" class="ap-form">
                <div class="ap-field">
                    <label class="ap-label">Tipo de entrada</label>
                    <select class="ap-select" name="kind" required ${isEdit ? 'disabled' : ''}>
                        <option value="blog" ${isEdit && post.kind === 'blog' ? 'selected' : ''}>📝 Blog Público</option>
                        <option value="diary" ${isEdit && post.kind === 'diary' ? 'selected' : ''}>📔 Diario Íntimo</option>
                    </select>
                </div>
                <div class="ap-field">
                    <label class="ap-label">Título</label>
                    <input class="ap-input" type="text" name="title" required maxlength="160" value="${isEdit ? escapeHtml(post.title) : ''}" placeholder="Título romántico e inspirador…">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Categoría</label>
                    <input class="ap-input" type="text" name="category" maxlength="80" value="${isEdit ? escapeHtml(post.category || '') : ''}" placeholder="Ej. Poesía, Reflexiones, Recuerdos…">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Extracto breve</label>
                    <input class="ap-input" type="text" name="excerpt" maxlength="500" value="${isEdit ? escapeHtml(post.excerpt || '') : ''}" placeholder="Una frase o resumen para cautivar al lector…">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Contenido completo</label>
                    <textarea class="ap-textarea" name="body" required rows="6" maxlength="30000" placeholder="Escribe aquí con libertad y belleza…">${isEdit ? escapeHtml(post.body) : ''}</textarea>
                </div>
                <div class="ap-field">
                    <label class="ap-label">Estado inicial</label>
                    <select class="ap-select" name="status" required>
                        <option value="published" ${isEdit && post.status === 'published' ? 'selected' : ''}>✦ Publicado de inmediato</option>
                        <option value="draft" ${isEdit && post.status === 'draft' ? 'selected' : ''}>✏️ Guardar como Borrador</option>
                    </select>
                </div>
                <div class="ap-actions">
                    <button class="ap-btn-primary" type="submit">${isEdit ? '💾 Guardar Cambios' : '🌸 Publicar'}</button>
                    <button class="ap-btn-outline" type="button" data-modal-close>Cancelar</button>
                </div>
            </form>
        `;
        openModal(title, html);

        const form = document.getElementById('admin-post-modal-form');
        form.querySelector('[data-modal-close]').onclick = closeModal;
        form.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());

            try {
                if (isEdit) {
                    await apiRequest(`/admin/posts/${post.id}`, 'PUT', payload);
                    notify('Publicación actualizada con éxito 🌸');
                } else {
                    await apiRequest('/admin/posts', 'POST', payload);
                    notify('¡Nueva publicación creada en el jardín! 🌸');
                }
                closeModal();
                loadPosts();
            } catch (_) {}
        };
    }

    document.getElementById('admin-posts-kind')?.addEventListener('change', () => loadPosts(1));
    document.getElementById('admin-posts-status')?.addEventListener('change', () => loadPosts(1));
    document.getElementById('admin-posts-search')?.addEventListener('input', debounce(() => loadPosts(1), 350));

    // ── 4. QUIZ «CONOCIENDO A CARLA» ──
    async function loadQuizData() {
        // Cargar configuración y recompensa
        try {
            const data = await apiRequest('/admin/quiz-settings');
            const settings = data.settings || {};
            const form = document.getElementById('admin-quiz-settings-form');
            if (form) {
                if (settings.rate_limit_attempts) form.rate_limit_attempts.value = settings.rate_limit_attempts;
                if (settings.rate_limit_window) form.rate_limit_window.value = settings.rate_limit_window;
                if (settings.questions_required) form.questions_required.value = settings.questions_required;
            }

            const preview = document.getElementById('admin-quiz-reward-preview');
            const deleteBtn = document.getElementById('admin-quiz-reward-delete');
            if (settings.reward_image_path && preview) {
                preview.innerHTML = `<img src="/storage/${settings.reward_image_path}" alt="Recompensa Quiz" style="max-height: 160px; border-radius: 12px; box-shadow: 0 4px 14px rgba(0,0,0,0.1);">`;
                preview.hidden = false;
                if (deleteBtn) deleteBtn.hidden = false;
            } else if (preview) {
                preview.hidden = true;
                if (deleteBtn) deleteBtn.hidden = true;
            }
        } catch (_) {}

        // Cargar preguntas
        loadQuizQuestions();
    }

    async function loadQuizQuestions() {
        const tbody = document.querySelector('#admin-quiz-questions-table tbody');
        if (!tbody) return;
        tbody.innerHTML = `<tr><td colspan="5" class="admin-table-loading">Cargando preguntas de amor… 🧩</td></tr>`;

        try {
            const data = await apiRequest('/admin/quiz-questions');
            const questions = data.questions || [];
            if (questions.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="admin-table-empty">No hay preguntas creadas aún. Añade la primera con el botón de arriba.</td></tr>`;
                return;
            }

            tbody.innerHTML = questions.map(q => `
                <tr>
                    <td><strong>#${q.id}</strong></td>
                    <td><strong>${escapeHtml(q.question)}</strong></td>
                    <td><span class="ap-badge-count">${(q.answer_hashes || []).length} respuestas válidas</span></td>
                    <td>
                        <button class="ap-badge-toggle ${q.is_active ? 'is-active' : ''}" data-toggle-quiz-q="${q.id}">
                            ${q.is_active ? '✦ Activa' : 'Desactivada'}
                        </button>
                    </td>
                    <td>
                        <div class="table-actions">
                            <button class="ap-action-btn edit" data-edit-quiz-q='${JSON.stringify(q)}' title="Editar">✏️</button>
                            <button class="ap-action-btn delete" data-delete-quiz-q="${q.id}" title="Eliminar">🗑️</button>
                        </div>
                    </td>
                </tr>
            `).join('');

            attachQuizQuestionEvents();
        } catch (_) {
            tbody.innerHTML = `<tr><td colspan="5" class="admin-table-empty">Error al cargar preguntas.</td></tr>`;
        }
    }

    function attachQuizQuestionEvents() {
        document.querySelectorAll('[data-toggle-quiz-q]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.toggleQuizQ;
                try {
                    await apiRequest(`/admin/quiz-questions/${id}/toggle`, 'POST');
                    notify('Estado de pregunta actualizado 🌸');
                    loadQuizQuestions();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-delete-quiz-q]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.deleteQuizQ;
                if (!await window.showConfirm({ title: '¿Eliminar pregunta?', message: '¿Segura que deseas eliminar esta pregunta del quiz?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
                try {
                    await apiRequest(`/admin/quiz-questions/${id}`, 'DELETE');
                    notify('Pregunta eliminada');
                    loadQuizQuestions();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-edit-quiz-q]').forEach(btn => {
            btn.onclick = () => {
                const q = JSON.parse(btn.dataset.editQuizQ);
                openQuizQuestionModal(q);
            };
        });
    }

    function openQuizQuestionModal(q = null) {
        const isEdit = Boolean(q);
        const title = isEdit ? 'Editar Pregunta del Quiz' : 'Añadir Pregunta sobre Carla Lorena';
        const html = `
            <form id="admin-quiz-q-form" class="ap-form">
                <div class="ap-field">
                    <label class="ap-label">Pregunta</label>
                    <input class="ap-input" type="text" name="question" required maxlength="500" value="${isEdit ? escapeHtml(q.question) : ''}" placeholder="¿Cuál es el postre o flor favorita de Carla?">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Variantes de respuesta correcta (separadas por coma o saltos)</label>
                    <textarea class="ap-textarea" name="variants" required rows="3" placeholder="Ej: Tulipán, tulipanes, Tulipan, TULIPANES">${isEdit ? 'Conservar respuestas actuales (o escribe nuevas aquí)' : ''}</textarea>
                    <p class="ap-file-hint">Permite admitir tildes, plurales y mayúsculas sin penalizar al jugador.</p>
                </div>
                <div class="ap-field ap-consent-field">
                    <label class="ap-consent-label">
                        <input type="checkbox" name="is_active" value="1" ${isEdit ? (q.is_active ? 'checked' : '') : 'checked'}>
                        <span>Pregunta activa en el quiz</span>
                    </label>
                </div>
                <div class="ap-actions">
                    <button class="ap-btn-primary" type="submit">${isEdit ? '💾 Guardar Cambios' : '🌸 Añadir Pregunta'}</button>
                    <button class="ap-btn-outline" type="button" data-modal-close>Cancelar</button>
                </div>
            </form>
        `;
        openModal(title, html);

        const form = document.getElementById('admin-quiz-q-form');
        form.querySelector('[data-modal-close]').onclick = closeModal;
        form.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(form);
            const rawVariants = formData.get('variants');
            const variants = rawVariants.split(/[\n,]+/).map(v => v.trim()).filter(Boolean);

            const payload = {
                question: formData.get('question'),
                is_active: formData.get('is_active') === '1'
            };
            if (variants.length > 0 && variants[0] !== 'Conservar respuestas actuales (o escribe nuevas aquí)') {
                payload.answer_variants = variants;
            }

            try {
                if (isEdit) {
                    await apiRequest(`/admin/quiz-questions/${q.id}`, 'PUT', payload);
                    notify('Pregunta actualizada con éxito 🌸');
                } else {
                    if (!payload.answer_variants || payload.answer_variants.length === 0) {
                        notify('Debes ingresar al menos una respuesta válida', true);
                        return;
                    }
                    await apiRequest('/admin/quiz-questions', 'POST', payload);
                    notify('Pregunta añadida al quiz 🌸');
                }
                closeModal();
                loadQuizQuestions();
            } catch (_) {}
        };
    }

    const quizSettingsForm = document.getElementById('admin-quiz-settings-form');
    if (quizSettingsForm) {
        quizSettingsForm.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(quizSettingsForm);
            const payload = {
                rate_limit_attempts: Number(formData.get('rate_limit_attempts')),
                rate_limit_window: Number(formData.get('rate_limit_window')),
                questions_required: Number(formData.get('questions_required'))
            };
            try {
                await apiRequest('/admin/quiz-settings', 'PUT', payload);
                notify('Configuración del quiz guardada con éxito 🌸');
            } catch (_) {}
        };
    }

    const quizRewardForm = document.getElementById('admin-quiz-reward-form');
    if (quizRewardForm) {
        quizRewardForm.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(quizRewardForm);
            try {
                await apiRequest('/admin/quiz-reward', 'POST', formData);
                notify('🌸 Foto de recompensa subida con éxito');
                loadQuizData();
            } catch (_) {}
        };

        document.getElementById('admin-quiz-reward-delete')?.addEventListener('click', async () => {
            if (!await window.showConfirm({ title: '¿Retirar recompensa?', message: '¿Deseas retirar la fotografía de recompensa del quiz?', confirmText: 'Retirar', type: 'danger' })) return;
            try {
                await apiRequest('/admin/quiz-reward', 'DELETE');
                notify('Foto de recompensa retirada');
                loadQuizData();
            } catch (_) {}
        });
    }

    // ── 5. ÁLBUMES DE FOTOGRAFÍAS ──
    async function loadAlbums() {
        const list = document.getElementById('admin-albums-list');
        if (!list) return;
        list.innerHTML = `<div class="admin-table-loading">Cargando álbumes de recuerdos… 📸</div>`;

        try {
            const data = await apiRequest('/admin/albums');
            const albums = data.albums?.data || [];

            if (albums.length === 0) {
                list.innerHTML = `
                    <div class="admin-empty-state">
                        <span class="empty-icon">📸</span>
                        <h3>No hay álbumes creados aún</h3>
                        <p>Crea el primer álbum para atesorar los momentos más hermosos de Carla.</p>
                        <button class="ap-cta-btn" type="button" data-admin-modal="album-create">＋ Nuevo álbum</button>
                    </div>
                `;
                list.querySelector('[data-admin-modal="album-create"]')?.addEventListener('click', () => openAlbumModal());
                return;
            }

            list.innerHTML = albums.map(album => `
                <div class="ap-album-card">
                    <div class="ap-album-card-header">
                        <div>
                            <h3 class="ap-album-title">📁 ${escapeHtml(album.title)}</h3>
                            <p class="ap-album-desc">${escapeHtml(album.description || 'Sin descripción')}</p>
                        </div>
                        <span class="ap-badge-count">${album.photos_count || 0} fotos</span>
                    </div>
                    <div class="ap-album-actions">
                        <button class="ap-btn-outline" data-manage-album="${album.id}">🖼️ Gestionar Fotos</button>
                        <button class="ap-action-btn edit" data-edit-album='${JSON.stringify(album)}'>✏️</button>
                        <button class="ap-action-btn delete" data-delete-album="${album.id}">🗑️</button>
                    </div>
                </div>
            `).join('');

            attachAlbumEvents();
        } catch (_) {
            list.innerHTML = `<div class="admin-table-empty">Error al cargar álbumes.</div>`;
        }
    }

    function attachAlbumEvents() {
        document.querySelectorAll('[data-delete-album]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.deleteAlbum;
                if (!await window.showConfirm({ title: '¿Eliminar álbum?', message: '¿Segura que deseas eliminar este álbum y todas sus fotos?', confirmText: 'Sí, eliminar todo', type: 'danger' })) return;
                try {
                    await apiRequest(`/admin/albums/${id}`, 'DELETE');
                    notify('Álbum eliminado');
                    loadAlbums();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-edit-album]').forEach(btn => {
            btn.onclick = () => {
                const album = JSON.parse(btn.dataset.editAlbum);
                openAlbumModal(album);
            };
        });

        document.querySelectorAll('[data-manage-album]').forEach(btn => {
            btn.onclick = () => {
                const id = btn.dataset.manageAlbum;
                openAlbumPhotosModal(id);
            };
        });
    }

    function openAlbumModal(album = null) {
        const isEdit = Boolean(album);
        const title = isEdit ? 'Editar Álbum' : 'Nuevo Álbum de Recuerdos';
        const html = `
            <form id="admin-album-form" class="ap-form">
                <div class="ap-field">
                    <label class="ap-label">Título del álbum</label>
                    <input class="ap-input" type="text" name="title" required maxlength="120" value="${isEdit ? escapeHtml(album.title) : ''}" placeholder="Ej. Sonrisas de Primavera, Viajes…">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Descripción o dedicatoria</label>
                    <textarea class="ap-textarea" name="description" rows="3" maxlength="4000" placeholder="Unas palabras para acompañar esta colección…">${isEdit ? escapeHtml(album.description || '') : ''}</textarea>
                </div>
                <div class="ap-actions">
                    <button class="ap-btn-primary" type="submit">${isEdit ? '💾 Guardar Cambios' : '🌸 Crear Álbum'}</button>
                    <button class="ap-btn-outline" type="button" data-modal-close>Cancelar</button>
                </div>
            </form>
        `;
        openModal(title, html);

        const form = document.getElementById('admin-album-form');
        form.querySelector('[data-modal-close]').onclick = closeModal;
        form.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());

            try {
                if (isEdit) {
                    await apiRequest(`/admin/albums/${album.id}`, 'PUT', payload);
                    notify('Álbum actualizado 🌸');
                } else {
                    await apiRequest('/admin/albums', 'POST', payload);
                    notify('¡Nuevo álbum creado con cariño! 🌸');
                }
                closeModal();
                loadAlbums();
            } catch (_) {}
        };
    }

    async function openAlbumPhotosModal(albumId) {
        const title = 'Fotografías del Álbum';
        const html = `
            <div class="album-photos-manager">
                <form id="admin-add-photo-form" class="ap-form ap-file-field" enctype="multipart/form-data">
                    <h4 style="margin: 0 0 10px; font-family: var(--serif-editorial);">＋ Añadir Foto al Álbum</h4>
                    <div class="ap-field">
                        <label class="ap-label">Título de la foto</label>
                        <input class="ap-input" type="text" name="title" required placeholder="Ej. Atardecer juntos">
                    </div>
                    <div class="ap-field">
                        <label class="ap-label">Archivo de imagen</label>
                        <input class="ap-file-input" type="file" name="photo" accept="image/*" required>
                    </div>
                    <div class="ap-actions" style="margin-top: 10px; padding-top: 10px;">
                        <button class="ap-btn-primary" type="submit">🌸 Subir Fotografía</button>
                    </div>
                </form>
                <div class="ap-divider"><span>✿</span></div>
                <div id="album-photos-grid" class="album-photos-grid">Cargando fotos…</div>
            </div>
        `;
        openModal(title, html);

        const grid = document.getElementById('album-photos-grid');
        async function loadPhotos() {
            try {
                const data = await apiRequest(`/admin/albums/${albumId}/photos`);
                const photos = data.photos?.data || [];
                if (photos.length === 0) {
                    grid.innerHTML = `<p class="admin-table-empty">Este álbum aún no tiene fotos. ¡Sube la primera!</p>`;
                    return;
                }
                grid.innerHTML = photos.map(photo => `
                    <div class="photo-card-item">
                        <img src="/storage/${photo.path}" alt="${escapeHtml(photo.title)}">
                        <div class="photo-info">
                            <strong>${escapeHtml(photo.title)}</strong>
                            <div class="photo-actions">
                                <button class="fav-btn ${photo.is_favorite ? 'is-fav' : ''}" data-fav-photo="${photo.id}">${photo.is_favorite ? '❤️ Favorita' : '🤍'}</button>
                                <button class="del-btn" data-del-photo="${photo.id}">🗑️</button>
                            </div>
                        </div>
                    </div>
                `).join('');

                grid.querySelectorAll('[data-fav-photo]').forEach(b => {
                    b.onclick = async () => {
                        await apiRequest(`/admin/photos/${b.dataset.favPhoto}/favorite`, 'POST');
                        loadPhotos();
                    };
                });

                grid.querySelectorAll('[data-del-photo]').forEach(b => {
                    b.onclick = async () => {
                        if (!await window.showConfirm({ title: '¿Eliminar fotografía?', message: '¿Eliminar esta foto del álbum?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
                        await apiRequest(`/admin/albums/${albumId}/photos/${b.dataset.delPhoto}`, 'DELETE');
                        notify('Foto eliminada');
                        loadPhotos();
                        loadAlbums();
                    };
                });
            } catch (_) {
                grid.innerHTML = `<p class="admin-table-empty">Error al cargar fotos.</p>`;
            }
        }

        loadPhotos();

        const form = document.getElementById('admin-add-photo-form');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(form);
            try {
                await apiRequest(`/admin/albums/${albumId}/photos`, 'POST', formData);
                notify('🌸 Foto añadida al álbum');
                form.reset();
                loadPhotos();
                loadAlbums();
            } catch (_) {}
        };
    }

    // ── 6. MEDIA & AUDIS/VIDEOS ──
    async function loadMedia(page = 1) {
        const tbody = document.querySelector('#admin-media-table tbody');
        const pagination = document.getElementById('admin-media-pagination');
        if (!tbody) return;

        const sourceType = document.getElementById('admin-media-source')?.value || '';
        const mediaType = document.getElementById('admin-media-type')?.value || '';

        tbody.innerHTML = `<tr><td colspan="7" class="admin-table-loading">Cargando archivos multimedia… 🎵</td></tr>`;

        try {
            const url = `/admin/media?page=${page}&source_type=${encodeURIComponent(sourceType)}&media_type=${encodeURIComponent(mediaType)}`;
            const data = await apiRequest(url);
            const mediaList = data.media?.data || [];

            if (mediaList.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" class="admin-table-empty">No hay archivos multimedia encontrados.</td></tr>`;
                return;
            }

            tbody.innerHTML = mediaList.map(m => `
                <tr>
                    <td><strong>#${m.id}</strong></td>
                    <td><span class="ap-badge-kind ${m.source_type}">${m.source_type}</span></td>
                    <td>${m.media_type === 'video' ? '🎬 Video' : '🎵 Audio'}</td>
                    <td><strong>${escapeHtml(m.title)}</strong></td>
                    <td>${m.file_size ? `${(m.file_size / (1024 * 1024)).toFixed(1)} MB` : 'Enlace'}</td>
                    <td>${new Date(m.created_at).toLocaleDateString()}</td>
                    <td>
                        <div class="table-actions">
                            <button class="ap-action-btn edit" data-edit-media='${JSON.stringify(m)}' title="Editar">✏️</button>
                            <button class="ap-action-btn delete" data-delete-media="${m.id}" title="Eliminar">🗑️</button>
                        </div>
                    </td>
                </tr>
            `).join('');

            renderPagination(pagination, data.media, loadMedia);
            attachMediaEvents();
        } catch (_) {
            tbody.innerHTML = `<tr><td colspan="7" class="admin-table-empty">Error al cargar media.</td></tr>`;
        }
    }

    function attachMediaEvents() {
        document.querySelectorAll('[data-delete-media]').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.deleteMedia;
                if (!await window.showConfirm({ title: '¿Eliminar archivo?', message: '¿Segura que deseas eliminar este archivo multimedia?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
                try {
                    await apiRequest(`/admin/media/${id}`, 'DELETE');
                    notify('Archivo multimedia eliminado');
                    loadMedia();
                } catch (_) {}
            };
        });

        document.querySelectorAll('[data-edit-media]').forEach(btn => {
            btn.onclick = () => {
                const media = JSON.parse(btn.dataset.editMedia);
                openMediaModal(media);
            };
        });
    }

    function openMediaModal(media = null) {
        const isEdit = Boolean(media);
        const title = isEdit ? 'Editar Multimedia' : 'Añadir Archivo Multimedia';
        const html = `
            <form id="admin-media-form" class="ap-form" enctype="multipart/form-data">
                <div class="ap-field">
                    <label class="ap-label">Título</label>
                    <input class="ap-input" type="text" name="title" required maxlength="160" value="${isEdit ? escapeHtml(media.title) : ''}" placeholder="Ej. Melodía serena del jardín">
                </div>
                <div class="ap-field">
                    <label class="ap-label">Tipo de Contenido</label>
                    <select class="ap-select" name="media_type" required>
                        <option value="audio" ${isEdit && media.media_type === 'audio' ? 'selected' : ''}>🎵 Audio / Canción</option>
                        <option value="video" ${isEdit && media.media_type === 'video' ? 'selected' : ''}>🎬 Video</option>
                    </select>
                </div>
                ${!isEdit ? `
                    <div class="ap-field">
                        <label class="ap-label">Fuente</label>
                        <select class="ap-select" id="media-source-select" name="source_type" required>
                            <option value="upload">⬆️ Subir archivo directo (MP3, MP4, WebM)</option>
                            <option value="youtube">▶️ Enlace de YouTube</option>
                            <option value="external_audio">🎧 Enlace MP3 externo (HTTPS)</option>
                        </select>
                    </div>
                    <div id="media-upload-field" class="ap-field ap-file-field">
                        <label class="ap-label">Seleccionar Archivo</label>
                        <input class="ap-file-input" type="file" name="file" accept="audio/*,video/*">
                    </div>
                    <div id="media-link-field" class="ap-field" hidden>
                        <label class="ap-label">URL del Recurso</label>
                        <input class="ap-input" type="url" name="source_url" placeholder="https://www.youtube.com/watch?v=...">
                    </div>
                ` : ''}
                <div class="ap-field">
                    <label class="ap-label">Descripción</label>
                    <textarea class="ap-textarea" name="description" rows="3" maxlength="4000" placeholder="Dedicatoria o detalles sobre esta melodía…">${isEdit ? escapeHtml(media.description || '') : ''}</textarea>
                </div>
                <div class="ap-actions">
                    <button class="ap-btn-primary" type="submit">${isEdit ? '💾 Guardar Cambios' : '🌸 Añadir Media'}</button>
                    <button class="ap-btn-outline" type="button" data-modal-close>Cancelar</button>
                </div>
            </form>
        `;
        openModal(title, html);

        const form = document.getElementById('admin-media-form');
        form.querySelector('[data-modal-close]').onclick = closeModal;

        const sourceSelect = document.getElementById('media-source-select');
        const uploadField = document.getElementById('media-upload-field');
        const linkField = document.getElementById('media-link-field');

        if (sourceSelect) {
            sourceSelect.onchange = () => {
                const isUpload = sourceSelect.value === 'upload';
                uploadField.hidden = !isUpload;
                linkField.hidden = isUpload;
            };
        }

        form.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(form);

            try {
                if (isEdit) {
                    await apiRequest(`/admin/media/${media.id}`, 'PUT', {
                        title: formData.get('title'),
                        description: formData.get('description'),
                        media_type: formData.get('media_type')
                    });
                    notify('Multimedia actualizado 🌸');
                } else {
                    await apiRequest('/admin/media', 'POST', formData);
                    notify('¡Multimedia añadido con éxito! 🌸');
                }
                closeModal();
                loadMedia();
            } catch (_) {}
        };
    }

    document.getElementById('admin-media-source')?.addEventListener('change', () => loadMedia(1));
    document.getElementById('admin-media-type')?.addEventListener('change', () => loadMedia(1));

    // ── 7. AJUSTES GLOBALES ──
    async function loadSettings() {
        try {
            const data = await apiRequest('/admin/settings');
            const form = document.getElementById('admin-settings-form');
            if (!form) return;

            form.quiz_rate_limit_attempts.value = data.quiz_rate_limit_attempts || 10;
            form.quiz_rate_limit_window.value = data.quiz_rate_limit_window || 1;
            form.quiz_questions_required.value = data.quiz_questions_required || 10;
            form.max_upload_size_mb.value = data.max_upload_size_mb || 100;
            const turnUrlsEl = form.querySelector('#setting-webrtc-turn-urls');
            if (turnUrlsEl) turnUrlsEl.value = data.webrtc_turn_urls || '';
            const turnUserEl = form.querySelector('#setting-webrtc-turn-username');
            if (turnUserEl) turnUserEl.value = data.webrtc_turn_username || '';
            const turnApiEl = form.querySelector('#setting-webrtc-turn-api-url');
            if (turnApiEl) turnApiEl.value = data.webrtc_turn_api_url || '';
            const ytKeyEl = form.querySelector('#setting-youtube-api-key');
            if (ytKeyEl && data.youtube_api_key_configured) {
                ytKeyEl.placeholder = 'API Key configurada (déjalo vacío para mantener actual)';
            }
            const guestToggle = form.querySelector('#setting-allow-guest-statuses');
            if (guestToggle) {
                guestToggle.checked = data.allow_guest_statuses !== false;
            }
        } catch (_) {}
    }

    const settingsForm = document.getElementById('admin-settings-form');
    if (settingsForm) {
        settingsForm.onsubmit = async (e) => {
            e.preventDefault();
            const formData = new FormData(settingsForm);
            const payload = {
                quiz_rate_limit_attempts: Number(formData.get('quiz_rate_limit_attempts')),
                quiz_rate_limit_window: Number(formData.get('quiz_rate_limit_window')),
                quiz_questions_required: Number(formData.get('quiz_questions_required')),
                max_upload_size_mb: Number(formData.get('max_upload_size_mb')),
                allow_guest_statuses: Boolean(settingsForm.querySelector('#setting-allow-guest-statuses')?.checked)
            };

            try {
                const newChatPwd = String(formData.get('private_chat_pairing_password') || '').trim();
                if (newChatPwd) {
                    payload.private_chat_pairing_password = newChatPwd;
                }
                payload.webrtc_turn_urls = String(formData.get('webrtc_turn_urls') || '').trim();
                payload.webrtc_turn_username = String(formData.get('webrtc_turn_username') || '').trim();
                payload.webrtc_turn_api_url = String(formData.get('webrtc_turn_api_url') || '').trim();
                const turnCred = String(formData.get('webrtc_turn_credential') || '').trim();
                if (turnCred) {
                    payload.webrtc_turn_credential = turnCred;
                }
                const ytKey = String(formData.get('youtube_api_key') || '').trim();
                if (ytKey) {
                    payload.youtube_api_key = ytKey;
                }
                await apiRequest('/admin/settings', 'PUT', payload);
                const pwdEl = settingsForm.querySelector('#setting-private-chat-password');
                if (pwdEl) pwdEl.value = '';
                const turnCredEl = settingsForm.querySelector('#setting-webrtc-turn-credential');
                if (turnCredEl) turnCredEl.value = '';
                const ytKeyEl = settingsForm.querySelector('#setting-youtube-api-key');
                if (ytKeyEl) {
                    if (ytKey) ytKeyEl.placeholder = 'API Key configurada (déjalo vacío para mantener actual)';
                    ytKeyEl.value = '';
                }
                notify('Configuración global del jardín guardada 🌸');
            } catch (_) {}
        };
    }

    // ── Conexión de Botones de Modal CTA ──
    document.querySelectorAll('[data-admin-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
            const modalType = btn.dataset.adminModal;
            if (modalType === 'user-create') openUserModal();
            else if (modalType === 'post-create') openPostModal();
            else if (modalType === 'quiz-question-create') openQuizQuestionModal();
            else if (modalType === 'album-create') openAlbumModal();
            else if (modalType === 'media-create') openMediaModal();
        });
    });

    // ── Conexión con los Tabs de Administración ──
    const adminTabs = document.querySelectorAll('.admin-tab[data-tab]');
    const adminPanels = document.querySelectorAll('.admin-panel');

    function switchAdminTab(tabName) {
        const targetId = 'admin-' + tabName;

        adminTabs.forEach(t => {
            const isActive = t.getAttribute('data-tab') === tabName;
            t.classList.toggle('is-active', isActive);
            t.setAttribute('aria-selected', String(isActive));
        });

        adminPanels.forEach(panel => {
            if (panel.id === targetId) {
                panel.classList.add('is-active');
                panel.removeAttribute('hidden');
            } else {
                panel.classList.remove('is-active');
                panel.setAttribute('hidden', '');
            }
        });

        if (tabName === 'gallery') initGalleryManager();
        else if (tabName === 'users') loadUsers();
        else if (tabName === 'profile') loadProfile();
        else if (tabName === 'posts') loadPosts();
        else if (tabName === 'quiz') loadQuizData();
        else if (tabName === 'albums') loadAlbums();
        else if (tabName === 'media') loadMedia();
        else if (tabName === 'season-audios') loadSeasonAudios();
        else if (tabName === 'settings') loadSettings();
        else if (tabName === 'traffic') loadTraffic();
    }

    // ═══════════════════════════════════════════════════════════════════════
    //  MÓDULO: SONIDOS DEL CLIMA Y ESTACIONES
    // ═══════════════════════════════════════════════════════════════════════
    const seasonAudioForm = document.getElementById('admin-season-audio-form');
    const seasonAudioTable = document.getElementById('admin-season-audios-table');
    const seasonAudioTbody = seasonAudioTable?.querySelector('tbody');
    const seasonAudioFilter = document.getElementById('filter-season-audios');
    const seasonAudioRefreshBtn = document.getElementById('btn-refresh-season-audios');
    const seasonAudioUploadStatus = document.getElementById('season-audio-upload-status');
    const seasonAudioSubmitBtn = document.getElementById('btn-submit-season-audio');

    const seasonNamesMap = {
        'spring': '🌸 Primavera',
        'rain': '🌧️ Lluvia',
        'summer': '☀️ Verano',
        'autumn': '🍂 Otoño',
        'winter': '❄️ Invierno',
        'stars': '🌠 Estrellas',
        'bubbles': '🫧 Burbujas',
        'clear': '✨ Calma'
    };

    let currentPlayingAudio = null;

    async function loadSeasonAudios() {
        if (!seasonAudioTbody) return;
        seasonAudioTbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 24px; color: var(--text-muted);">
                    Cargando sonidos del clima...
                </td>
            </tr>
        `;

        const filter = seasonAudioFilter?.value || '';
        const url = `/admin/season-audios${filter ? '?season=' + encodeURIComponent(filter) : ''}`;
        let data = null;
        try {
            data = await apiRequest(url);
        } catch (_) {
            seasonAudioTbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 24px; color: var(--frambuesa);">
                        No se pudieron cargar los sonidos. Intenta nuevamente.
                    </td>
                </tr>
            `;
            return;
        }

        const audios = data?.audios || [];
        if (audios.length === 0) {
            seasonAudioTbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 32px; color: var(--text-muted);">
                        No hay sonidos cargados para esta estación. ¡Sube tus audios arriba!
                    </td>
                </tr>
            `;
            return;
        }

        seasonAudioTbody.innerHTML = audios.map(audio => {
            const seasonLabel = seasonNamesMap[audio.season] || audio.season;
            const sizeMb = (audio.file_size / (1024 * 1024)).toFixed(2);
            const statusBadge = audio.is_active
                ? '<span class="status-badge is-active" style="color: #059669; font-weight: 600;">✓ Activo</span>'
                : '<span class="status-badge" style="color: var(--text-muted);">Inactivo</span>';

            return `
                <tr data-audio-id="${audio.id}">
                    <td><strong>#${audio.id}</strong></td>
                    <td><span class="season-badge" style="display: inline-block; padding: 4px 10px; border-radius: 9999px; background: rgba(209,77,114,0.08); font-size: 12px; font-weight: 600;">${escapeHtml(seasonLabel)}</span></td>
                    <td>
                        <strong style="display: block; color: var(--text-primary); font-size: 13.5px;">${escapeHtml(audio.title || 'Sin título')}</strong>
                        <small style="color: var(--text-muted); font-size: 11px;">${escapeHtml(audio.original_name || '')}</small>
                    </td>
                    <td>
                        <audio controls preload="none" src="${escapeHtml(audio.url)}" style="height: 32px; width: 180px;"></audio>
                    </td>
                    <td><span style="font-size: 12px; color: var(--text-muted);">${sizeMb} MB</span></td>
                    <td>${statusBadge}</td>
                    <td>
                        <div class="row-actions" style="display: flex; gap: 6px; align-items: center;">
                            <button type="button" class="btn-action-sm btn-toggle-audio" data-id="${audio.id}" title="${audio.is_active ? 'Desactivar audio' : 'Activar audio'}" style="padding: 4px 8px; font-size: 11px; border-radius: 6px; border: 1px solid var(--border-editorial); background: #fff; cursor: pointer;">
                                ${audio.is_active ? '⏸ Pausar' : '▶ Activar'}
                            </button>
                            <button type="button" class="btn-action-sm btn-delete-audio" data-id="${audio.id}" title="Eliminar sonido" style="padding: 4px 8px; font-size: 11px; border-radius: 6px; border: 1px solid #fee2e2; background: #fef2f2; color: #dc2626; cursor: pointer;">
                                🗑️
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // Eventos para botones de activar/desactivar y borrar
        seasonAudioTbody.querySelectorAll('.btn-toggle-audio').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                btn.disabled = true;
                try {
                    await apiRequest(`/admin/season-audios/${id}/toggle`, 'POST');
                    notify('Estado del audio actualizado con éxito.');
                    loadSeasonAudios();
                    if (window.reloadGardenSeasonAudios) window.reloadGardenSeasonAudios();
                } catch (_) {
                    btn.disabled = false;
                }
            });
        });

        seasonAudioTbody.querySelectorAll('.btn-delete-audio').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                if (!await window.showConfirm({ title: '¿Eliminar audio?', message: '¿Estás seguro de que deseas eliminar este audio de la estación?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
                btn.disabled = true;
                try {
                    await apiRequest(`/admin/season-audios/${id}`, 'DELETE');
                    notify('Audio eliminado correctamente.');
                    loadSeasonAudios();
                    if (window.reloadGardenSeasonAudios) window.reloadGardenSeasonAudios();
                } catch (_) {
                    btn.disabled = false;
                }
            });
        });
    }

    seasonAudioFilter?.addEventListener('change', () => loadSeasonAudios());
    seasonAudioRefreshBtn?.addEventListener('click', () => loadSeasonAudios());

    // Subida múltiple o individual de audios
    if (seasonAudioForm) {
        seasonAudioForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(seasonAudioForm);
            const fileInput = document.getElementById('season-audio-files');

            if (!fileInput?.files || fileInput.files.length === 0) {
                notify('Por favor selecciona al menos un archivo de audio.', true);
                return;
            }

            if (seasonAudioSubmitBtn) seasonAudioSubmitBtn.disabled = true;
            if (seasonAudioUploadStatus) {
                seasonAudioUploadStatus.style.display = 'inline';
                seasonAudioUploadStatus.textContent = 'Subiendo ' + fileInput.files.length + ' audio(s)... por favor espera.';
            }

            try {
                const response = await fetch('/admin/season-audios', {
                    method: 'POST',
                    headers: {
                        'X-CSRF-TOKEN': csrfToken(),
                        'Accept': 'application/json'
                    },
                    body: formData
                });

                const data = await response.json().catch(() => ({}));

                if (response.ok && data.success) {
                    notify(data.message || 'Audios cargados con éxito.');
                    seasonAudioForm.reset();
                    loadSeasonAudios();
                    if (window.reloadGardenSeasonAudios) window.reloadGardenSeasonAudios();
                } else {
                    notify(data.error || data.message || 'Error al subir los audios. Revisa el tamaño y formato.', true);
                }
            } catch (err) {
                notify('Ocurrió un error en la conexión al subir.', true);
            } finally {
                if (seasonAudioSubmitBtn) seasonAudioSubmitBtn.disabled = false;
                if (seasonAudioUploadStatus) seasonAudioUploadStatus.style.display = 'none';
            }
        });
    }

    adminTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.getAttribute('data-tab');
            switchAdminTab(tabName);
        });
    });

    // Cargar tab inicial si ya está activo
    const activeTab = document.querySelector('.admin-tab.is-active')?.getAttribute('data-tab');
    if (activeTab && activeTab !== 'dashboard') {
        const tabEl = document.querySelector(`.admin-tab[data-tab="${activeTab}"]`);
        tabEl?.click();
    }

    // ── Helpers ──
    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function debounce(func, wait) {
        let timeout;
        return function (...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    function renderPagination(container, paginator, loadFn) {
        if (!container || !paginator || paginator.last_page <= 1) {
            if (container) container.innerHTML = '';
            return;
        }

        const { current_page, last_page } = paginator;
        let html = '';

        if (current_page > 1) {
            html += `<button type="button" data-page="${current_page - 1}">← Anterior</button>`;
        }

        for (let i = 1; i <= last_page; i++) {
            if (i === 1 || i === last_page || (i >= current_page - 2 && i <= current_page + 2)) {
                html += `<button type="button" class="${i === current_page ? 'active' : ''}" data-page="${i}">${i}</button>`;
            } else if (i === current_page - 3 || i === current_page + 3) {
                html += `<span>…</span>`;
            }
        }

        if (current_page < last_page) {
            html += `<button type="button" data-page="${current_page + 1}">Siguiente →</button>`;
        }

        container.innerHTML = html;
        container.querySelectorAll('button[data-page]').forEach(b => {
            b.onclick = () => loadFn(Number(b.dataset.page));
        });
    }

    // =========================================================================
    // GESTIÓN DINÁMICA DE GALERÍA, DESTINOS Y POEMAS
    // =========================================================================
    let galleryItemsCache = [];
    let destinationsCache = [];
    let poemsCache = [];

    function initGalleryManager() {
        initGallerySubtabs();
        loadAdminGalleryItems();
        loadAdminDestinations();
        loadAdminPoems();
        setupGalleryForms();
    }

    function initGallerySubtabs() {
        const subtabs = document.querySelectorAll('.admin-subtab');
        subtabs.forEach(btn => {
            btn.onclick = () => {
                const target = btn.dataset.subtab;
                subtabs.forEach(b => {
                    b.classList.remove('is-active', 'button-primary');
                    b.classList.add('button-outline');
                });
                btn.classList.add('is-active', 'button-primary');
                btn.classList.remove('button-outline');

                ['art', 'dest', 'poem'].forEach(sub => {
                    const el = document.getElementById('subpanel-' + sub);
                    if (el) el.style.display = (sub === target) ? 'block' : 'none';
                });
            };
        });
    }

    function bindImagePreview(fileInputId, urlInputId, previewImgId, placeholderId, dropzoneLabelId) {
        const fileInput = document.getElementById(fileInputId);
        const urlInput = document.getElementById(urlInputId);
        const previewImg = document.getElementById(previewImgId);
        const placeholder = document.getElementById(placeholderId);
        const dropzoneLabel = document.getElementById(dropzoneLabelId);

        if (fileInput) {
            fileInput.addEventListener('change', () => {
                if (fileInput.files && fileInput.files[0]) {
                    const file = fileInput.files[0];
                    if (dropzoneLabel) {
                        dropzoneLabel.textContent = file.name + ' (' + (file.size / 1024).toFixed(0) + ' KB)';
                    }
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        if (previewImg) {
                            previewImg.src = e.target.result;
                            previewImg.style.display = 'block';
                        }
                        if (placeholder) placeholder.style.display = 'none';
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        if (urlInput) {
            const handleUrl = () => {
                const val = urlInput.value.trim();
                if (val && (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/'))) {
                    if (previewImg) {
                        previewImg.src = val;
                        previewImg.style.display = 'block';
                    }
                    if (placeholder) placeholder.style.display = 'none';
                } else if (!fileInput?.files?.length) {
                    if (previewImg) {
                        previewImg.src = '';
                        previewImg.style.display = 'none';
                    }
                    if (placeholder) placeholder.style.display = 'flex';
                }
            };
            urlInput.addEventListener('input', handleUrl);
            urlInput.addEventListener('change', handleUrl);
        }
    }

    function resetImagePreview(previewImgId, placeholderId, dropzoneLabelId, defaultLabel) {
        const previewImg = document.getElementById(previewImgId);
        const placeholder = document.getElementById(placeholderId);
        const dropzoneLabel = document.getElementById(dropzoneLabelId);
        if (previewImg) {
            previewImg.src = '';
            previewImg.style.display = 'none';
        }
        if (placeholder) placeholder.style.display = 'flex';
        if (dropzoneLabel) dropzoneLabel.textContent = defaultLabel || 'Seleccionar archivo del dispositivo';
    }

    async function loadAdminGalleryItems() {
        const grid = document.getElementById('admin-gallery-grid');
        if (!grid) return;
        grid.innerHTML = '<p style="color:#64748b; font-size:13px;">Cargando obras de la galería...</p>';
        try {
            const res = await fetch('/admin/gallery', {
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
            });
            const data = await res.json();
            galleryItemsCache = data.items || [];
            renderAdminGalleryGrid(galleryItemsCache);
        } catch (e) {
            grid.innerHTML = '<p style="color:#e11d48; font-size:13px;">Error al cargar la galería.</p>';
        }
    }

    function renderAdminGalleryGrid(items) {
        const grid = document.getElementById('admin-gallery-grid');
        if (!grid) return;
        if (!items || items.length === 0) {
            grid.innerHTML = '<p style="color:#64748b; font-size:13px; grid-column:1/-1;">No hay obras registradas aún.</p>';
            return;
        }

        grid.innerHTML = items.map(item => `
            <div class="curation-grid-item-card">
                <div class="curation-item-thumb">
                    <img src="${item.image_url || ('/storage/' + item.image_path)}" alt="${item.title}" loading="lazy" onerror="this.onerror=null;this.src='/images/mockups/propuesta_b_natural_light.png';">
                    <span class="curation-item-category-badge">${item.category}</span>
                </div>
                <div class="curation-item-body">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                        <h5 class="curation-item-title">${item.title}</h5>
                        ${item.pill ? `<span class="curation-item-pill">🌸 ${item.pill}</span>` : ''}
                    </div>
                    ${item.tag_label ? `<small style="font-size:10px; color:#94a3b8; font-weight:600; letter-spacing:0.06em;">${item.tag_label}</small>` : ''}
                    ${item.quote ? `<p class="curation-item-quote">«${item.quote.replace(/[«»]/g, '')}»</p>` : ''}
                </div>
                <div class="curation-item-footer">
                    <button type="button" class="button button-sm button-outline" onclick="editGalleryItem(${item.id})" style="flex:1; font-size:11.5px; padding:6px 10px; border-radius:50px;">✏️ Editar</button>
                    <button type="button" class="button button-sm button-outline" onclick="deleteGalleryItem(${item.id})" style="flex:1; font-size:11.5px; padding:6px 10px; border-radius:50px; color:#e11d48; border-color:rgba(225,29,72,0.3);">🗑️ Eliminar</button>
                </div>
            </div>
        `).join('');
    }

    window.editGalleryItem = function(id) {
        const item = galleryItemsCache.find(i => i.id === id);
        if (!item) return;

        document.getElementById('gallery-item-id').value = item.id;
        document.getElementById('gallery-input-title').value = item.title;
        document.getElementById('gallery-input-category').value = item.category;
        document.getElementById('gallery-input-pill').value = item.pill || '';
        document.getElementById('gallery-input-tag').value = item.tag_label || '';
        document.getElementById('gallery-input-quote').value = item.quote || '';
        document.getElementById('gallery-input-url').value = (item.image_path && item.image_path.startsWith('http')) ? item.image_path : '';
        document.getElementById('gallery-input-file').value = '';

        document.getElementById('gallery-form-title-text').textContent = 'Editar Obra: ' + item.title;
        document.getElementById('gallery-submit-btn-text').textContent = 'Actualizar Obra';
        document.getElementById('gallery-cancel-edit-btn').style.display = 'inline-flex';

        const modeBadge = document.getElementById('gallery-mode-badge');
        if (modeBadge) {
            modeBadge.textContent = 'Modo Edición #' + item.id;
            modeBadge.classList.add('is-editing');
        }

        // Live preview of existing image
        if (item.image_url) {
            const img = document.getElementById('gallery-preview-img');
            const placeholder = document.getElementById('gallery-preview-placeholder');
            if (img) {
                img.src = item.image_url;
                img.style.display = 'block';
            }
            if (placeholder) placeholder.style.display = 'none';
        }

        const dropLabel = document.getElementById('gallery-dropzone-label');
        if (dropLabel) dropLabel.textContent = 'Cambiar archivo de imagen (opcional)';

        const form = document.getElementById('admin-gallery-form');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    window.deleteGalleryItem = async function(id) {
        if (!await window.showConfirm({ title: '¿Eliminar obra?', message: '¿Estás seguro de que deseas eliminar esta obra de la galería?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
        try {
            const res = await fetch(`/admin/gallery/${id}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            if (res.ok) {
                notify('Obra eliminada de la galería');
                loadAdminGalleryItems();
            } else {
                notify('Error al eliminar la obra', 'error');
            }
        } catch (e) {
            notify('Error de conexión', 'error');
        }
    };

    async function loadAdminDestinations() {
        const grid = document.getElementById('admin-dest-grid');
        if (!grid) return;
        grid.innerHTML = '<p style="color:#64748b; font-size:13px;">Cargando destinos...</p>';
        try {
            const res = await fetch('/admin/destinations', {
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
            });
            const data = await res.json();
            destinationsCache = data.destinations || [];
            renderAdminDestinationsGrid(destinationsCache);
        } catch (e) {
            grid.innerHTML = '<p style="color:#e11d48; font-size:13px;">Error al cargar los destinos.</p>';
        }
    }

    function renderAdminDestinationsGrid(destinations) {
        const grid = document.getElementById('admin-dest-grid');
        if (!grid) return;
        if (!destinations || destinations.length === 0) {
            grid.innerHTML = '<p style="color:#64748b; font-size:13px; grid-column:1/-1;">No hay destinos registrados aún.</p>';
            return;
        }

        grid.innerHTML = destinations.map(d => `
            <div class="curation-grid-item-card">
                <div class="curation-item-thumb">
                    <img src="${d.image_url || ('/storage/' + d.image_path)}" alt="${d.title}" loading="lazy" onerror="this.onerror=null;this.src='/images/mockups/propuesta_b_natural_light.png';">
                    <span class="curation-item-category-badge">✈️ ${d.location_tag}</span>
                </div>
                <div class="curation-item-body">
                    <h5 class="curation-item-title">${d.title}</h5>
                    <p class="curation-item-quote" style="color:#475569;">${d.description}</p>
                </div>
                <div class="curation-item-footer">
                    <button type="button" class="button button-sm button-outline" onclick="editDestination(${d.id})" style="flex:1; font-size:11.5px; padding:6px 10px; border-radius:50px;">✏️ Editar</button>
                    <button type="button" class="button button-sm button-outline" onclick="deleteDestination(${d.id})" style="flex:1; font-size:11.5px; padding:6px 10px; border-radius:50px; color:#e11d48; border-color:rgba(225,29,72,0.3);">🗑️ Eliminar</button>
                </div>
            </div>
        `).join('');
    }

    window.editDestination = function(id) {
        const dest = destinationsCache.find(d => d.id === id);
        if (!dest) return;

        document.getElementById('dest-item-id').value = dest.id;
        document.getElementById('dest-input-title').value = dest.title;
        document.getElementById('dest-input-tag').value = dest.location_tag;
        document.getElementById('dest-input-desc').value = dest.description;
        document.getElementById('dest-input-url').value = (dest.image_path && dest.image_path.startsWith('http')) ? dest.image_path : '';
        document.getElementById('dest-input-file').value = '';

        document.getElementById('dest-form-title-text').textContent = 'Editar Destino: ' + dest.title;
        document.getElementById('dest-submit-btn-text').textContent = 'Actualizar Destino';
        document.getElementById('dest-cancel-edit-btn').style.display = 'inline-flex';

        const modeBadge = document.getElementById('dest-mode-badge');
        if (modeBadge) {
            modeBadge.textContent = 'Modo Edición #' + dest.id;
            modeBadge.classList.add('is-editing');
        }

        if (dest.image_url) {
            const img = document.getElementById('dest-preview-img');
            const placeholder = document.getElementById('dest-preview-placeholder');
            if (img) {
                img.src = dest.image_url;
                img.style.display = 'block';
            }
            if (placeholder) placeholder.style.display = 'none';
        }

        const dropLabel = document.getElementById('dest-dropzone-label');
        if (dropLabel) dropLabel.textContent = 'Cambiar archivo de imagen (opcional)';

        document.getElementById('admin-dest-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    window.deleteDestination = async function(id) {
        if (!await window.showConfirm({ title: '¿Eliminar destino?', message: '¿Eliminar este destino del mapa de sueños?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
        try {
            const res = await fetch(`/admin/destinations/${id}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            if (res.ok) {
                notify('Destino eliminado');
                loadAdminDestinations();
            } else {
                notify('Error al eliminar el destino', 'error');
            }
        } catch (e) {
            notify('Error de conexión', 'error');
        }
    };

    async function loadAdminPoems() {
        const grid = document.getElementById('admin-poem-grid');
        if (!grid) return;
        grid.innerHTML = '<p style="color:#64748b; font-size:13px;">Cargando antología...</p>';
        try {
            const res = await fetch('/admin/poems', {
                headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
            });
            const data = await res.json();
            poemsCache = data.poems || [];
            renderAdminPoemsGrid(poemsCache);
        } catch (e) {
            grid.innerHTML = '<p style="color:#e11d48; font-size:13px;">Error al cargar poemas.</p>';
        }
    }

    function renderAdminPoemsGrid(poems) {
        const grid = document.getElementById('admin-poem-grid');
        if (!grid) return;
        if (!poems || poems.length === 0) {
            grid.innerHTML = '<p style="color:#64748b; font-size:13px; grid-column:1/-1;">No hay poemas registrados aún.</p>';
            return;
        }

        grid.innerHTML = poems.map(p => `
            <div class="curation-grid-item-card" style="padding:18px 20px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                    <strong style="font-size:1.05rem; color:#881337; font-family:var(--serif-editorial), Georgia, serif;">📜 ${p.title}</strong>
                    ${p.mood ? `<span style="font-size:11px; color:#9d174d; background:#fdf2f8; padding:3px 10px; border-radius:999px; font-weight:600;">${p.mood}</span>` : ''}
                </div>
                <div style="font-size:12px; color:#334155; line-height:1.6; background:linear-gradient(135deg, #fff7f9 0%, #ffffff 100%); padding:12px 14px; border-radius:12px; font-style:italic; border:1px solid rgba(244,114,182,0.2); white-space:pre-line; margin-bottom:10px;">
                    ${p.stanza1 ? p.stanza1.replace(/<br>/g, '\n') : ''}
                    ${p.stanza2 ? '\n\n' + p.stanza2.replace(/<br>/g, '\n') : ''}
                </div>
                ${p.signature ? `<div style="font-size:11px; color:#64748b; font-style:italic; margin-bottom:12px;">✍️ ${p.signature}</div>` : ''}
                <div style="display:flex; gap:8px; border-top:1px solid rgba(241,245,249,0.9); padding-top:12px;">
                    <button type="button" class="button button-sm button-outline" onclick="editPoem(${p.id})" style="flex:1; font-size:11.5px; padding:6px 10px; border-radius:50px;">✏️ Editar</button>
                    <button type="button" class="button button-sm button-outline" onclick="deletePoem(${p.id})" style="flex:1; font-size:11.5px; padding:6px 10px; border-radius:50px; color:#e11d48; border-color:rgba(225,29,72,0.3);">🗑️ Eliminar</button>
                </div>
            </div>
        `).join('');
    }

    window.editPoem = function(id) {
        const poem = poemsCache.find(p => p.id === id);
        if (!poem) return;

        document.getElementById('poem-item-id').value = poem.id;
        document.getElementById('poem-input-title').value = poem.title;
        document.getElementById('poem-input-mood').value = poem.mood || '';
        document.getElementById('poem-input-s1').value = poem.stanza1 ? poem.stanza1.split('<br>').join('\n') : '';
        document.getElementById('poem-input-s2').value = poem.stanza2 ? poem.stanza2.split('<br>').join('\n') : '';
        document.getElementById('poem-input-sig').value = poem.signature || '';

        document.getElementById('poem-form-title-text').textContent = 'Editar Poema: ' + poem.title;
        document.getElementById('poem-submit-btn-text').textContent = 'Actualizar Poema';
        document.getElementById('poem-cancel-edit-btn').style.display = 'inline-flex';

        const modeBadge = document.getElementById('poem-mode-badge');
        if (modeBadge) {
            modeBadge.textContent = 'Modo Edición #' + poem.id;
            modeBadge.classList.add('is-editing');
        }

        document.getElementById('admin-poem-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    window.deletePoem = async function(id) {
        if (!await window.showConfirm({ title: '¿Eliminar poema?', message: '¿Eliminar este poema de la antología?', confirmText: 'Sí, eliminar', type: 'danger' })) return;
        try {
            const res = await fetch(`/admin/poems/${id}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            if (res.ok) {
                notify('Poema eliminado');
                loadAdminPoems();
            } else {
                notify('Error al eliminar el poema', 'error');
            }
        } catch (e) {
            notify('Error de conexión', 'error');
        }
    };

    function setupGalleryForms() {
        // Wire live image preview handlers
        bindImagePreview('gallery-input-file', 'gallery-input-url', 'gallery-preview-img', 'gallery-preview-placeholder', 'gallery-dropzone-label');
        bindImagePreview('dest-input-file', 'dest-input-url', 'dest-preview-img', 'dest-preview-placeholder', 'dest-dropzone-label');

        // Form Galería
        const galleryForm = document.getElementById('admin-gallery-form');
        const cancelGalleryBtn = document.getElementById('gallery-cancel-edit-btn');
        if (galleryForm) {
            galleryForm.onsubmit = async (e) => {
                e.preventDefault();
                const itemId = document.getElementById('gallery-item-id').value;
                const fd = new FormData(galleryForm);
                const isUpdate = Boolean(itemId);
                const url = isUpdate ? `/admin/gallery/${itemId}` : '/admin/gallery';
                if (isUpdate) fd.append('_method', 'PUT');

                const statusEl = document.getElementById('gallery-form-status');
                statusEl.textContent = 'Guardando...';

                try {
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                            'Accept': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: fd
                    });
                    const data = await res.json();
                    if (res.ok) {
                        notify(data.message || 'Obra guardada');
                        statusEl.textContent = '';
                        galleryForm.reset();
                        document.getElementById('gallery-item-id').value = '';
                        document.getElementById('gallery-form-title-text').textContent = 'Añadir Nueva Obra a la Galería';
                        document.getElementById('gallery-submit-btn-text').textContent = 'Guardar en Galería';
                        cancelGalleryBtn.style.display = 'none';

                        const modeBadge = document.getElementById('gallery-mode-badge');
                        if (modeBadge) {
                            modeBadge.textContent = 'Modo Creación';
                            modeBadge.classList.remove('is-editing');
                        }
                        resetImagePreview('gallery-preview-img', 'gallery-preview-placeholder', 'gallery-dropzone-label');

                        loadAdminGalleryItems();
                    } else {
                        statusEl.textContent = data.message || 'Error al guardar';
                        notify(data.message || 'Error', 'error');
                    }
                } catch (err) {
                    statusEl.textContent = 'Error de conexión';
                }
            };
        }

        if (cancelGalleryBtn) {
            cancelGalleryBtn.onclick = () => {
                galleryForm.reset();
                document.getElementById('gallery-item-id').value = '';
                document.getElementById('gallery-form-title-text').textContent = 'Añadir Nueva Obra a la Galería';
                document.getElementById('gallery-submit-btn-text').textContent = 'Guardar en Galería';
                cancelGalleryBtn.style.display = 'none';
                document.getElementById('gallery-form-status').textContent = '';

                const modeBadge = document.getElementById('gallery-mode-badge');
                if (modeBadge) {
                    modeBadge.textContent = 'Modo Creación';
                    modeBadge.classList.remove('is-editing');
                }
                resetImagePreview('gallery-preview-img', 'gallery-preview-placeholder', 'gallery-dropzone-label');
            };
        }

        // Form Destinos
        const destForm = document.getElementById('admin-dest-form');
        const cancelDestBtn = document.getElementById('dest-cancel-edit-btn');
        if (destForm) {
            destForm.onsubmit = async (e) => {
                e.preventDefault();
                const destId = document.getElementById('dest-item-id').value;
                const fd = new FormData(destForm);
                const isUpdate = Boolean(destId);
                const url = isUpdate ? `/admin/destinations/${destId}` : '/admin/destinations';
                if (isUpdate) fd.append('_method', 'PUT');

                const statusEl = document.getElementById('dest-form-status');
                statusEl.textContent = 'Guardando...';

                try {
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                            'Accept': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: fd
                    });
                    const data = await res.json();
                    if (res.ok) {
                        notify(data.message || 'Destino guardado');
                        statusEl.textContent = '';
                        destForm.reset();
                        document.getElementById('dest-item-id').value = '';
                        document.getElementById('dest-form-title-text').textContent = 'Añadir Destino al Mapa de Sueños';
                        document.getElementById('dest-submit-btn-text').textContent = 'Guardar Destino';
                        cancelDestBtn.style.display = 'none';

                        const modeBadge = document.getElementById('dest-mode-badge');
                        if (modeBadge) {
                            modeBadge.textContent = 'Modo Creación';
                            modeBadge.classList.remove('is-editing');
                        }
                        resetImagePreview('dest-preview-img', 'dest-preview-placeholder', 'dest-dropzone-label');

                        loadAdminDestinations();
                    } else {
                        statusEl.textContent = data.message || 'Error';
                        notify(data.message || 'Error', 'error');
                    }
                } catch (err) {
                    statusEl.textContent = 'Error de conexión';
                }
            };
        }

        if (cancelDestBtn) {
            cancelDestBtn.onclick = () => {
                destForm.reset();
                document.getElementById('dest-item-id').value = '';
                document.getElementById('dest-form-title-text').textContent = 'Añadir Destino al Mapa de Sueños';
                document.getElementById('dest-submit-btn-text').textContent = 'Guardar Destino';
                cancelDestBtn.style.display = 'none';
                document.getElementById('dest-form-status').textContent = '';

                const modeBadge = document.getElementById('dest-mode-badge');
                if (modeBadge) {
                    modeBadge.textContent = 'Modo Creación';
                    modeBadge.classList.remove('is-editing');
                }
                resetImagePreview('dest-preview-img', 'dest-preview-placeholder', 'dest-dropzone-label');
            };
        }

        // Form Poemas
        const poemForm = document.getElementById('admin-poem-form');
        const cancelPoemBtn = document.getElementById('poem-cancel-edit-btn');
        if (poemForm) {
            poemForm.onsubmit = async (e) => {
                e.preventDefault();
                const poemId = document.getElementById('poem-item-id').value;
                const isUpdate = Boolean(poemId);
                const url = isUpdate ? `/admin/poems/${poemId}` : '/admin/poems';

                const s1 = document.getElementById('poem-input-s1').value.trim().split('\n').join('<br>');
                const s2 = document.getElementById('poem-input-s2').value.trim().split('\n').join('<br>');

                const payload = {
                    title: document.getElementById('poem-input-title').value.trim(),
                    mood: document.getElementById('poem-input-mood').value.trim(),
                    stanza1: s1,
                    stanza2: s2,
                    signature: document.getElementById('poem-input-sig').value.trim(),
                };

                const statusEl = document.getElementById('poem-form-status');
                statusEl.textContent = 'Guardando...';

                try {
                    const res = await fetch(url, {
                        method: isUpdate ? 'PUT' : 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                            'Accept': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify(payload)
                    });
                    const data = await res.json();
                    if (res.ok) {
                        notify(data.message || 'Poema guardado');
                        statusEl.textContent = '';
                        poemForm.reset();
                        document.getElementById('poem-item-id').value = '';
                        document.getElementById('poem-form-title-text').textContent = 'Añadir Poema a la Antología';
                        document.getElementById('poem-submit-btn-text').textContent = 'Guardar Poema';
                        const pMode = document.getElementById('poem-mode-badge'); if (pMode) { pMode.textContent = 'Modo Creación'; pMode.classList.remove('is-editing'); }
                        cancelPoemBtn.style.display = 'none';
                        loadAdminPoems();
                    } else {
                        statusEl.textContent = data.message || 'Error';
                        notify(data.message || 'Error', 'error');
                    }
                } catch (err) {
                    statusEl.textContent = 'Error de conexión';
                }
            };
        }

        if (cancelPoemBtn) {
            cancelPoemBtn.onclick = () => {
                poemForm.reset();
                document.getElementById('poem-item-id').value = '';
                document.getElementById('poem-form-title-text').textContent = 'Añadir Poema a la Antología';
                document.getElementById('poem-submit-btn-text').textContent = 'Guardar Poema';
                        const pMode = document.getElementById('poem-mode-badge'); if (pMode) { pMode.textContent = 'Modo Creación'; pMode.classList.remove('is-editing'); }
                cancelPoemBtn.style.display = 'none';
                document.getElementById('poem-form-status').textContent = '';
            };
        }
    }



    // ═══════════════════════════════════════════════════════════════════════
    //  MÓDULO: AUDITORÍA Y MONITOREO DE TRÁFICO EN TIEMPO REAL
    // ═══════════════════════════════════════════════════════════════════════
    let trafficCurrentPage = 1;
    let trafficRefreshInterval = null;

    async function loadTraffic(page = 1) {
        trafficCurrentPage = page;
        const type = document.getElementById('traffic-filter-type')?.value || 'all';
        const screen = document.getElementById('traffic-filter-screen')?.value || 'all';
        const range = document.getElementById('traffic-filter-range')?.value || 'today';
        const search = document.getElementById('traffic-search-input')?.value?.trim() || '';

        const params = new URLSearchParams({
            page: page,
            type: type,
            filter: type,
            screen: screen,
            range: range,
            search: search,
            q: search
        });

        const tbody = document.querySelector('#admin-traffic-table tbody');
        if (tbody && page === 1 && !trafficRefreshInterval) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#94a3b8;">Cargando registros de tráfico... 🌸</td></tr>';
        }

        try {
            const res = await fetch('/admin/traffic?' + params.toString(), {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) {
                throw new Error('HTTP ' + res.status + ' (' + res.statusText + ')');
            }

            const data = await res.json();

            // Render stats / metrics
            const stats = data.stats || data.metrics || {};
            const elOnline = document.getElementById('traffic-stat-online');
            const elVisits = document.getElementById('traffic-stat-visits');
            const elUniques = document.getElementById('traffic-stat-uniques');
            const elReg = document.getElementById('traffic-stat-registered');
            const elTop = document.getElementById('traffic-stat-topscreen');

            if (elOnline) elOnline.textContent = stats.online_now ?? 0;
            if (elVisits) elVisits.textContent = stats.visits_today ?? 0;
            if (elUniques) elUniques.textContent = stats.unique_visitors_today ?? 0;
            if (elReg) elReg.textContent = stats.registered_users_today ?? stats.registered_today ?? 0;
            if (elTop) elTop.textContent = stats.top_screen_today ?? stats.top_screen ?? 'inicio';

            // Resolve list and pagination safely
            let visitsList = [];
            let paginator = null;

            if (Array.isArray(data.visits)) {
                visitsList = data.visits;
            } else if (data.visits && typeof data.visits === 'object') {
                paginator = data.visits;
                if (Array.isArray(data.visits.data)) {
                    visitsList = data.visits.data;
                }
            }

            if (data.pagination) {
                paginator = data.pagination;
            }

            renderTrafficTable(visitsList);
            renderTrafficPagination(paginator);
        } catch (err) {
            console.error('Error loading traffic:', err);
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#ef4444;">Error al cargar registros de tráfico (' + escapeHtml(err.message || 'Error de conexión') + ').</td></tr>';
            }
        }
    }

    function renderTrafficTable(visits) {
        const tbody = document.querySelector('#admin-traffic-table tbody');
        if (!tbody) return;

        if (!Array.isArray(visits) || visits.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:32px; color:#94a3b8;">No se encontraron visitas que coincidan con los filtros aplicados.</td></tr>';
            return;
        }

        const fiveMinAgo = Date.now() - 5 * 60 * 1000;

        tbody.innerHTML = visits.map(v => {
            const lastSeenTime = v.last_seen_at ? new Date(v.last_seen_at).getTime() : (v.created_at ? new Date(v.created_at).getTime() : 0);
            const isOnline = Boolean(v.is_online) || (lastSeenTime > fiveMinAgo);

            const statusDot = isOnline
                ? '<span class="live-pulse-dot" style="display:inline-block; width:9px; height:9px; background:#22c55e; margin-right:6px;" title="En línea ahora"></span>'
                : '<span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:#94a3b8; margin-right:6px;" title="Desconectado"></span>';

            const userName = v.user?.name || v.user_name || '';
            const userEmail = v.user?.email || v.user_email || '';
            const isRegistered = Boolean(v.user_id || v.is_registered || userName);

            const userBadge = isRegistered
                ? `<div style="display:flex; align-items:center; gap:6px;">
                     ${statusDot}
                     <div>
                       <strong style="color:#0284c7; display:block;">${escapeHtml(userName || ('Usuario #' + v.user_id))}</strong>
                       ${userEmail ? `<span style="font-size:0.75rem; color:#64748b;">${escapeHtml(userEmail)}</span>` : ''}
                     </div>
                   </div>`
                : `<div style="display:flex; align-items:center; gap:6px;">
                     ${statusDot}
                     <span style="color:#64748b; font-size:0.85rem;">🌐 Invitado ${escapeHtml((v.visitor_uuid || '').slice(0, 8))}</span>
                   </div>`;

            const device = v.device || v.device_type || 'Escritorio';
            const deviceIcon = /móvil|movil|mobile|phone/i.test(device) ? '📱' : (/tablet|ipad/i.test(device) ? '💻' : '🖥️');
            const browser = v.browser || 'Navegador';
            const os = v.os ? ` (${escapeHtml(v.os)})` : '';
            const deviceLabel = `<span style="font-size:0.85rem;">${deviceIcon} ${escapeHtml(device)} / <strong>${escapeHtml(browser)}</strong>${os}</span>`;

            const durationText = v.formatted_duration || (Number(v.duration_seconds || 0) + 's');
            const screenName = v.screen || v.current_screen || 'inicio';
            const lastSeenText = v.formatted_last_seen || v.last_seen_at || v.created_at || '—';

            return `
                <tr>
                    <td style="font-size:0.8rem; color:#94a3b8; font-family:monospace;">#${v.id}</td>
                    <td>${userBadge}</td>
                    <td>${deviceLabel}</td>
                    <td>
                        <span class="ap-badge" style="background:rgba(14, 165, 233, 0.1); color:#0284c7; font-weight:600; padding:3px 8px; border-radius:12px; font-size:0.8rem;">
                            📍 ${escapeHtml(screenName)}
                        </span>
                    </td>
                    <td style="font-family:monospace; font-size:0.8rem; color:#475569;">
                        ${escapeHtml(v.ip_address || '—')}
                    </td>
                    <td style="font-size:0.85rem; color:#334155; font-weight:500;">
                        ⏱️ ${escapeHtml(durationText)}
                    </td>
                    <td style="font-size:0.8rem; color:#64748b;" title="${escapeHtml(v.created_at || '')}">
                        ${escapeHtml(lastSeenText)}
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderTrafficPagination(p) {
        const nav = document.getElementById('admin-traffic-pagination');
        if (!nav) return;

        if (!p || !p.last_page || p.last_page <= 1) {
            nav.innerHTML = '';
            return;
        }

        let html = `<div style="display:flex; justify-content:space-between; align-items:center; width:100%; padding:12px 4px; font-size:0.85rem; color:#64748b;">`;
        html += `<span>Página ${p.current_page} de ${p.last_page} (${p.total} registros)</span>`;
        html += `<div style="display:flex; gap:8px;">`;

        if (p.current_page > 1) {
            html += `<button class="ap-btn-secondary btn-traffic-page" data-page="${p.current_page - 1}" type="button">« Anterior</button>`;
        }
        if (p.current_page < p.last_page) {
            html += `<button class="ap-btn-secondary btn-traffic-page" data-page="${p.current_page + 1}" type="button">Siguiente »</button>`;
        }

        html += `</div></div>`;
        nav.innerHTML = html;

        nav.querySelectorAll('.btn-traffic-page').forEach(b => {
            b.onclick = () => {
                const targetPage = Number(b.dataset.page);
                if (targetPage) loadTraffic(targetPage);
            };
        });
    }

    function initTrafficEvents() {
        const btnRefresh = document.getElementById('btn-refresh-traffic');
        if (btnRefresh) {
            btnRefresh.onclick = () => {
                notify('Actualizando métricas de tráfico... 🔄');
                loadTraffic(trafficCurrentPage);
            };
        }

        const filterType = document.getElementById('traffic-filter-type');
        const filterScreen = document.getElementById('traffic-filter-screen');
        const filterRange = document.getElementById('traffic-filter-range');
        const searchInput = document.getElementById('traffic-search-input');

        filterType?.addEventListener('change', () => loadTraffic(1));
        filterScreen?.addEventListener('change', () => loadTraffic(1));
        filterRange?.addEventListener('change', () => loadTraffic(1));

        let searchDebounce = null;
        searchInput?.addEventListener('input', () => {
            clearTimeout(searchDebounce);
            searchDebounce = setTimeout(() => loadTraffic(1), 350);
        });

        const btnPurge = document.getElementById('btn-purge-traffic');
        if (btnPurge) {
            btnPurge.onclick = async () => {
                if (!await window.showConfirm({
                    title: '¿Purgar registros antiguos?',
                    message: '¿Deseas eliminar los registros de tráfico con más de 30 días de antigüedad para optimizar la base de datos?',
                    confirmText: 'Sí, purgar',
                    type: 'danger'
                })) return;

                try {
                    const res = await fetch('/admin/traffic/purge', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                            'Accept': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'
                        },
                        body: JSON.stringify({ days: 30 })
                    });
                    const d = await res.json();
                    if (res.ok) {
                        notify(d.message || 'Registros antiguos purgados');
                        loadTraffic(1);
                    } else {
                        notify(d.message || 'Error al purgar', 'error');
                    }
                } catch (e) {
                    notify('Error de conexión al purgar tráfico', 'error');
                }
            };
        }

        // Live polling every 15s when traffic tab is open
        const trafficPanel = document.getElementById('admin-traffic');
        if (trafficPanel) {
            const observer = new MutationObserver(() => {
                const isVisible = !trafficPanel.hasAttribute('hidden') && trafficPanel.classList.contains('is-active');
                if (isVisible) {
                    if (!trafficRefreshInterval) {
                        loadTraffic(trafficCurrentPage);
                        trafficRefreshInterval = setInterval(() => {
                            if (!trafficPanel.hasAttribute('hidden')) {
                                loadTraffic(trafficCurrentPage);
                            }
                        }, 15000);
                    }
                } else {
                    if (trafficRefreshInterval) {
                        clearInterval(trafficRefreshInterval);
                        trafficRefreshInterval = null;
                    }
                }
            });
            observer.observe(trafficPanel, { attributes: true, attributeFilter: ['hidden', 'class'] });
        }
    }

    initTrafficEvents();

}
