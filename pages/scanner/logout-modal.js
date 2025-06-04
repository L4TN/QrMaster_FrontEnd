function createLogoutModal() {
    const modalHtml = `
        <div id="logout-modal" class="modal">
            <div class="modal-content">
                <h2>Sair da Conta</h2>
                <p>Tem certeza que deseja sair?</p>
                <div class="modal-buttons">
                    <button id="confirm-logout" class="btn btn-danger">Sair</button>
                    <button id="cancel-logout" class="btn btn-secondary">Cancelar</button>
                </div>
            </div>
        </div>
    `;
    
    const modalContainer = document.createElement('div');
    modalContainer.innerHTML = modalHtml;
    document.body.appendChild(modalContainer.firstElementChild);

    const modal = document.getElementById('logout-modal');
    const confirmBtn = document.getElementById('confirm-logout');
    const cancelBtn = document.getElementById('cancel-logout');

    confirmBtn.addEventListener('click', () => {
        sessionStorage.clear();
        localStorage.clear();
        window.location.href = '/pages/login/login.component.html';
    });

    cancelBtn.addEventListener('click', () => modal.remove());

    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

function logout() {
    createLogoutModal();
}

window.logout = logout;
