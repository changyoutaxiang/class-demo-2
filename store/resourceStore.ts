import { create } from 'zustand';
import { Resource, ResourceAllocation, ResourceUtilization } from '@/types/professional';

interface ResourceStore {
  resources: Resource[];
  allocations: ResourceAllocation[];
  isLoading: boolean;
  error: string | null;
  selectedResource: Resource | null;

  // Actions
  fetchResources: (type?: string, department?: string) => Promise<void>;
  createResource: (resource: Partial<Resource>) => Promise<Resource>;
  updateResource: (id: string, resource: Partial<Resource>) => Promise<void>;
  deleteResource: (id: string) => Promise<void>;
  setSelectedResource: (resource: Resource | null) => void;

  // Allocation actions
  fetchAllocations: (projectId?: string, resourceId?: string) => Promise<void>;
  createAllocation: (allocation: Partial<ResourceAllocation>) => Promise<ResourceAllocation>;
  updateAllocation: (id: string, allocation: Partial<ResourceAllocation>) => Promise<void>;
  deleteAllocation: (id: string) => Promise<void>;

  // Computed values
  getResourcesByType: (type: string) => Resource[];
  getResourcesByDepartment: (department: string) => Resource[];
  getResourceUtilization: () => ResourceUtilization[];
  getOverallocatedResources: () => ResourceUtilization[];
  getAllocationsByResource: (resourceId: string) => ResourceAllocation[];
  getProjectAllocations: (projectId: string) => ResourceAllocation[];
}

export const useResourceStore = create<ResourceStore>((set, get) => ({
  resources: [],
  allocations: [],
  isLoading: false,
  error: null,
  selectedResource: null,

  fetchResources: async (type?: string, department?: string) => {
    set({ isLoading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (type && type !== 'all') params.append('type', type);
      if (department && department !== 'all') params.append('department', department);

      const url = `/api/resources${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('获取资源列表失败');

      const data = await response.json();
      set({ resources: data, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
    }
  },

  createResource: async (resource: Partial<Resource>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resource),
      });

      if (!response.ok) throw new Error('创建资源失败');

      const newResource = await response.json();
      set(state => ({
        resources: [...state.resources, newResource],
        isLoading: false
      }));
      return newResource;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateResource: async (id: string, resource: Partial<Resource>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/resources?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resource),
      });

      if (!response.ok) throw new Error('更新资源失败');

      const updatedResource = await response.json();
      set(state => ({
        resources: state.resources.map(r => r.id === id ? updatedResource : r),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteResource: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/resources?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除资源失败');

      set(state => ({
        resources: state.resources.filter(r => r.id !== id),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  setSelectedResource: (resource: Resource | null) => {
    set({ selectedResource: resource });
  },

  fetchAllocations: async (projectId?: string, resourceId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const params = new URLSearchParams();
      if (projectId && projectId !== 'all') params.append('project_id', projectId);
      if (resourceId && resourceId !== 'all') params.append('resource_id', resourceId);

      const url = `/api/resource-allocations${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('获取资源分配列表失败');

      const data = await response.json();
      set({ allocations: data, isLoading: false });
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
    }
  },

  createAllocation: async (allocation: Partial<ResourceAllocation>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch('/api/resource-allocations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(allocation),
      });

      if (!response.ok) throw new Error('创建资源分配失败');

      const newAllocation = await response.json();
      set(state => ({
        allocations: [...state.allocations, newAllocation],
        isLoading: false
      }));
      return newAllocation;
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  updateAllocation: async (id: string, allocation: Partial<ResourceAllocation>) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/resource-allocations?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(allocation),
      });

      if (!response.ok) throw new Error('更新资源分配失败');

      const updatedAllocation = await response.json();
      set(state => ({
        allocations: state.allocations.map(a => a.id === id ? updatedAllocation : a),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  deleteAllocation: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await fetch(`/api/resource-allocations?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('删除资源分配失败');

      set(state => ({
        allocations: state.allocations.filter(a => a.id !== id),
        isLoading: false
      }));
    } catch (error) {
      set({ error: (error as Error).message, isLoading: false });
      throw error;
    }
  },

  getResourcesByType: (type: string) => {
    return get().resources.filter(r => r.type === type);
  },

  getResourcesByDepartment: (department: string) => {
    return get().resources.filter(r => r.department === department);
  },

  getResourceUtilization: () => {
    const { resources, allocations } = get();

    return resources.map(resource => {
      const resourceAllocations = allocations.filter(a => a.resource_id === resource.id);

      const totalAllocatedHours = resourceAllocations.reduce((sum, allocation) => {
        return sum + allocation.allocated_hours;
      }, 0);

      // 假设一个月工作22天，每天availability_hours小时
      const monthlyAvailableHours = resource.availability_hours * 22;
      const utilizationRate = monthlyAvailableHours > 0
        ? (totalAllocatedHours / monthlyAvailableHours) * 100
        : 0;

      const projects = resourceAllocations.map(allocation => ({
        project_id: allocation.project_id || '',
        allocated_hours: allocation.allocated_hours,
      }));

      return {
        resource,
        totalAllocatedHours,
        utilizationRate: Math.min(utilizationRate, 100),
        projects,
        isOverallocated: utilizationRate > 100,
      };
    });
  },

  getOverallocatedResources: () => {
    return get().getResourceUtilization().filter(util => util.isOverallocated);
  },

  getAllocationsByResource: (resourceId: string) => {
    return get().allocations.filter(a => a.resource_id === resourceId);
  },

  getProjectAllocations: (projectId: string) => {
    return get().allocations.filter(a => a.project_id === projectId);
  },
}));