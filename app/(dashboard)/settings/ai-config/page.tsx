'use client';

import { useState, useEffect } from 'react';
import { FeatureList } from './components/feature-list';
import { ConfigEditor } from './components/config-editor';
import { EnhancedStatsPanel } from './components/stats-panel';
import type { AIFeatureConfigWithModels, AIConfigStats } from '@/types/ai-config';
import { Loader2 } from 'lucide-react';

export default function AIConfigPage() {
  const [features, setFeatures] = useState<AIFeatureConfigWithModels[]>([]);
  const [selectedFeature, setSelectedFeature] = useState<AIFeatureConfigWithModels | null>(null);
  const [stats, setStats] = useState<AIConfigStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  useEffect(() => {
    loadFeatures();
    loadStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter]);

  const loadFeatures = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        include_models: 'true',
      });

      if (categoryFilter) {
        params.append('category', categoryFilter);
      }

      const response = await fetch(`/api/ai-config/features?${params}`);
      if (!response.ok) throw new Error('Failed to load features');

      const data = await response.json();
      setFeatures(data.features || []);

      if (data.features && data.features.length > 0 && !selectedFeature) {
        setSelectedFeature(data.features[0]);
      }
    } catch (error) {
      console.error('Error loading features:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch('/api/ai-config/features?stats=true');
      if (!response.ok) throw new Error('Failed to load stats');

      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleFeatureSelect = (feature: AIFeatureConfigWithModels) => {
    setSelectedFeature(feature);
  };

  const handleFeatureUpdate = (updatedFeature: AIFeatureConfigWithModels) => {
    setFeatures(prev =>
      prev.map(f => f.id === updatedFeature.id ? updatedFeature : f)
    );
    setSelectedFeature(updatedFeature);
    loadStats();
  };

  const filteredFeatures = features.filter(f =>
    f.feature_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.feature_key.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <div className="flex-shrink-0 border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">🤖 AI配置管理</h1>
            <p className="mt-1 text-sm text-gray-500">
              统一管理所有AI功能的模型选择和提示词配置
            </p>
          </div>
        </div>
      </div>

      {stats && (
        <div className="flex-shrink-0">
          <EnhancedStatsPanel stats={stats} onStatsUpdate={loadStats} />
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <div className="w-80 flex-shrink-0 border-r border-gray-200 bg-white overflow-y-auto">
          <FeatureList
            features={filteredFeatures}
            selectedFeature={selectedFeature}
            onFeatureSelect={handleFeatureSelect}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
          />
        </div>

        <div className="flex-1 overflow-y-auto bg-gray-50">
          {selectedFeature ? (
            <ConfigEditor
              feature={selectedFeature}
              onUpdate={handleFeatureUpdate}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="text-center">
                <p className="text-lg">请从左侧选择一个AI功能</p>
                <p className="text-sm mt-2">开始配置模型和提示词</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}