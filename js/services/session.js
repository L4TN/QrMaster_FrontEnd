const SessionService = {
    setUser(userData) {
        // Store GUID separately as a strong key if available
        if (userData.guuid) {
            localStorage.setItem('currentUserGuid', userData.guuid);
        }
        localStorage.setItem('currentUser', JSON.stringify(userData));
    },

    getUser() {
        const userData = localStorage.getItem('currentUser');
        return userData ? JSON.parse(userData) : null;
    },

    getUserGuid() {
        return localStorage.getItem('currentUserGuid');
    },

    clear() {
        localStorage.removeItem('currentUser');
        localStorage.removeItem('currentUserGuid');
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
