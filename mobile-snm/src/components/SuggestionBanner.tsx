import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { CircleSuggestion } from '../types/map';

interface SuggestionBannerProps {
  suggestion?: CircleSuggestion;
  isCreating: boolean;
  onCreate: (suggestion: CircleSuggestion) => void;
  onDismiss: (id: string) => void;
}

export default function SuggestionBanner({
  suggestion,
  isCreating,
  onCreate,
  onDismiss,
}: SuggestionBannerProps) {
  if (!suggestion) return null;

  return (
    <View style={styles.suggestionBanner}>
      <View style={styles.suggestionTextCol}>
        <Text style={styles.suggestionBadge}>SMART CLIQUE DETECTED</Text>
        <Text style={styles.suggestionTitle}>Form "{suggestion.suggested_name}"?</Text>
        <Text style={styles.suggestionSub}>
          {suggestion.member_ids.length} mutual connections detected without a circle.
        </Text>
      </View>

      <View style={styles.suggestionActions}>
        <TouchableOpacity
          style={styles.createBtn}
          disabled={isCreating}
          onPress={() => onCreate(suggestion)}
        >
          {isCreating ? (
            <ActivityIndicator size="small" color="#090d16" />
          ) : (
            <Text style={styles.createBtnText}>Create</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.dismissBtn} onPress={() => onDismiss(suggestion.id)}>
          <Text style={styles.dismissBtnText}>Later</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  suggestionBanner: {
    position: 'absolute',
    bottom: 32,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#fbbf24',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  suggestionTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  suggestionBadge: {
    color: '#fbbf24',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  suggestionTitle: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
  },
  suggestionSub: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  suggestionActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  createBtn: {
    backgroundColor: '#fbbf24',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    marginRight: 8,
  },
  createBtnText: {
    color: '#090d16',
    fontWeight: '700',
    fontSize: 13,
  },
  dismissBtn: {
    paddingHorizontal: 8,
    paddingVertical: 9,
  },
  dismissBtnText: {
    color: '#64748b',
    fontWeight: '600',
    fontSize: 12,
  },
});