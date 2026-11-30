export const policies = {
  PermissionGroupPolicy: () => import('#policies/permission-group.policy'),
  StoragePolicy: () => import('#policies/storage.policy'),
  UserPolicy: () => import('#policies/user.policy'),
}

