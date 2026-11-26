<script setup>
defineProps({
    title: {
        type: String,
        default: 'Dashboard RH'
    }
})
</script>

<template>
    <header class="navbar">

        <div class="breadcrumb">
            <span>COMPÉTENCES</span>
            <span>/</span>
            <strong>{{ title }}</strong>
        </div>

        <div class="navbar-actions">

            <input
                type="search"
                placeholder="Rechercher dans l'application..."
            />

            <button class="notification-btn" type="button">
                <i class="bi bi-bell"></i>
            </button>

            <div class="profile-avatar">
                CM
            </div>

        </div>

    </header>
</template>

<style scoped>
.navbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 15px;
    padding: 16px 30px;
    background: white;
    border-bottom: 1px solid #e2e8f0;
}

.breadcrumb, .navbar-actions {
    display: flex;
    align-items: center;
    gap: 12px;
}

.breadcrumb {
    font-size: 13px;
    color: #94a3b8;
    margin: 0;
}

.breadcrumb strong {
    color: #334155;
}

.navbar-actions input {
    width: 260px;
    padding: 10px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
}

.notification-btn {
    background: white;
    border: 1px solid #e2e8f0;
    padding: 9px 12px;
    border-radius: 8px;
    color: #64748b;
    cursor: pointer;
}

.profile-avatar {
    background: #eadcff;
    color: #8055c9;
    padding: 10px;
    border-radius: 10px;
    font-weight: bold;
}
</style>