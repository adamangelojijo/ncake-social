import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { signInOrCreateAccount } from '../../api';
import { Profile } from '../types/map';

interface AuthScreenProps {
  onAuthenticated: (profile: Profile) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [username, setUsername] = useState('adam_dev');
  const [email, setEmail] = useState('adam@snm.app');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!username.trim()) {
      setErrorMsg('Please enter a username.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const profile = await signInOrCreateAccount({
        email,
        password,
        username,
        isSignUp,
      });
      onAuthenticated(profile);
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSwitch = async (demoUsername: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const profile = await signInOrCreateAccount({
        email: `${demoUsername}@snm.app`,
        password: 'password123',
        username: demoUsername,
        isSignUp: false,
      });
      onAuthenticated(profile);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.badge}>SPATIAL SOCIAL GRAPH</Text>
        <Text style={styles.title}>{isSignUp ? 'Create Account' : 'Sign In'}</Text>
        <Text style={styles.subtitle}>
          {isSignUp
            ? 'Spawn your node on the interactive social map.'
            : 'Enter your username to access your node and circles.'}
        </Text>

        {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

        <Text style={styles.label}>Username</Text>
        <TextInput
          style={styles.input}
          value={username}
          onChangeText={setUsername}
          placeholder="e.g. adam_dev"
          placeholderTextColor="#64748b"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="you@domain.com"
          placeholderTextColor="#64748b"
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor="#64748b"
          secureTextEntry
        />

        <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#090d16" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {isSignUp ? 'Create Node & Enter Map' : 'Sign In to Map'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.switchModeBtn}
          onPress={() => setIsSignUp((prev) => !prev)}
        >
          <Text style={styles.switchModeText}>
            {isSignUp
              ? 'Already have an account? Sign In'
              : "Don't have an account? Create one"}
          </Text>
        </TouchableOpacity>

        <View style={styles.divider} />
        <Text style={styles.quickLabel}>QUICK TEST SWITCH (TEST INVITES & VOTING)</Text>
        <View style={styles.quickRow}>
          <TouchableOpacity
            style={styles.quickChip}
            onPress={() => handleQuickSwitch('adam_dev')}
          >
            <Text style={styles.quickChipText}>@adam_dev</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickChip}
            onPress={() => handleQuickSwitch('nexus_connector')}
          >
            <Text style={styles.quickChipText}>@nexus_connector</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickChip}
            onPress={() => handleQuickSwitch('rogue_one')}
          >
            <Text style={styles.quickChipText}>@rogue_one</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  badge: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 4,
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    marginBottom: 10,
    fontWeight: '600',
  },
  label: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: '#38bdf8',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryBtnText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 15,
  },
  switchModeBtn: {
    alignItems: 'center',
    marginTop: 14,
  },
  switchModeText: {
    color: '#818cf8',
    fontSize: 13,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#1e293b',
    marginVertical: 18,
  },
  quickLabel: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 10,
    textAlign: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  quickChipText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
});