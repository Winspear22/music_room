import { vi } from 'vitest';

// Les modules natifs ne tournent pas sous Node : on les remplace par des doublures minimales.
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-device', () => ({ brand: 'Test', modelName: 'Phone', osName: 'Android', osVersion: '14' }));
