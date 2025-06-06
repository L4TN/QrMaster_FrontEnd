const SessionService = {
    setUser(userData) {
        localStorage.setItem('currentUser', JSON.stringify(userData));
    },

    getUser() {
        const userData = localStorage.getItem('currentUser');
        return userData ? JSON.parse(userData) : null;
    },

    clear() {
        localStorage.removeItem('currentUser');
    },

    isLoggedIn() {
        return !!this.getUser();
    },

    getUserRole() {
        const user = this.getUser();
        return user?.tipo || user?.tipo; // Compatibility with different formats
    },

    getUserRoleADM() {
        const user = this.getUser();
        return user?.cargo || user?.cargo; 
    }
};

// Make it available globally
window.SessionService = SessionService;
