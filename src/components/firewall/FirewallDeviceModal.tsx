import React, { useEffect, useMemo, useState } from 'react';
import { Code2, KeyRound, Lock, Server, Shield, Terminal, X } from 'lucide-react';
import {
  AUTH_TYPE_OPTIONS,
  DEFAULT_CUSTOM_DRIVER,
  FIREWALL_VENDOR_ADAPTERS,
  VENDOR_LIST,
} from './firewallAdapters';
import type {
  CustomDriverConfig,
  FirewallAuthType,
  FirewallConnectionMode,
  FirewallDevice,
  FirewallVendorId,
  SaveFirewallDevicePayload,
} from './types';

interface FirewallDeviceModalProps {
  open: boolean;
  editingDevice: FirewallDevice | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: SaveFirewallDevicePayload) => Promise<void>;
}

export const FirewallDeviceModal: React.FC<FirewallDeviceModalProps> = ({
  open,
  editingDevice,
  saving,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [vendor, setVendor] = useState<FirewallVendorId>('opnsense');
  const [connectionMode, setConnectionMode] = useState<FirewallConnectionMode>('local_bridge');
  const [host, setHost] = useState('192.168.10.1');
  const [port, setPort] = useState('443');
  const [directApiBaseUrl, setDirectApiBaseUrl] = useState('');
  const [authType, setAuthType] = useState<FirewallAuthType>('api_key_secret');
  const [addressListName, setAddressListName] = useState('ISP_BLACKLIST');

  // Dynamic auth fields
  const [bearerToken, setBearerToken] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sshPrivateKey, setSshPrivateKey] = useState('');

  // Custom driver mapping
  const [customDriver, setCustomDriver] = useState<CustomDriverConfig>(DEFAULT_CUSTOM_DRIVER);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingDevice) {
      setName(editingDevice.name);
      setRole(editingDevice.role);
      setVendor(editingDevice.vendor);
      setConnectionMode(editingDevice.connectionMode);
      setHost(editingDevice.host);
      setPort(String(editingDevice.port));
      setDirectApiBaseUrl(editingDevice.directApiBaseUrl || '');
      setAuthType(editingDevice.authType);
      setAddressListName(editingDevice.addressListName);
      setUsername(editingDevice.credentialsSummary.username || '');
      setBearerToken('');
      setApiKey('');
      setApiSecret('');
      setPassword('');
      setSshPrivateKey('');
      setCustomDriver(editingDevice.customDriver || DEFAULT_CUSTOM_DRIVER);
    } else {
      const def = FIREWALL_VENDOR_ADAPTERS.opnsense;
      setName('');
      setRole('Core Edge / DDoS Perimeter');
      setVendor('opnsense');
      setConnectionMode('local_bridge');
      setHost('192.168.10.1');
      setPort(String(def.defaultPort));
      setDirectApiBaseUrl('');
      setAuthType(def.defaultAuthType);
      setAddressListName(def.defaultAddressList);
      setBearerToken('');
      setApiKey('');
      setApiSecret('');
      setUsername('');
      setPassword('');
      setSshPrivateKey('');
      setCustomDriver(DEFAULT_CUSTOM_DRIVER);
    }
  }, [open, editingDevice]);

  const handleVendorChange = (nextVendor: FirewallVendorId) => {
    setVendor(nextVendor);
    const spec = FIREWALL_VENDOR_ADAPTERS[nextVendor];
    setPort(String(spec.defaultPort));
    setAuthType(spec.defaultAuthType);
    if (!editingDevice) {
      setAddressListName(spec.defaultAddressList);
    }
  };

  const liveDriverPreview = useMemo(() => {
    const spec = FIREWALL_VENDOR_ADAPTERS[vendor];
    return spec.buildBlockPreview(
      {
        host: host.trim() || '192.168.10.1',
        port: Number(port) || spec.defaultPort,
        addressListName: addressListName.trim() || 'ISP_BLACKLIST',
        customDriver: vendor === 'custom' ? customDriver : undefined,
      },
      '45.133.1.84'
    );
  }, [vendor, host, port, addressListName, customDriver]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedPort = Number(port);
    if (!name.trim()) {
      setFormError('Enter a clear device name (e.g., Core-Edge-FW-01).');
      return;
    }
    if (!host.trim()) {
      setFormError('Enter the firewall management host or LAN IP.');
      return;
    }
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setFormError('Port must be an integer between 1 and 65535.');
      return;
    }
    if (connectionMode === 'direct_rest' && directApiBaseUrl.trim() && !directApiBaseUrl.trim().startsWith('https://')) {
      setFormError('Direct REST API URL must begin with https://.');
      return;
    }

    try {
      await onSave({
        id: editingDevice?.id,
        name: name.trim(),
        role: role.trim() || 'Edge Perimeter Firewall',
        vendor,
        connectionMode,
        host: host.trim(),
        port: parsedPort,
        directApiBaseUrl: connectionMode === 'direct_rest' ? directApiBaseUrl.trim() || undefined : undefined,
        authType,
        credentials: {
          bearerToken: bearerToken.trim() || undefined,
          apiKey: apiKey.trim() || undefined,
          apiSecret: apiSecret.trim() || undefined,
          username: username.trim() || undefined,
          password: password.trim() || undefined,
          sshPrivateKey: sshPrivateKey.trim() || undefined,
        },
        addressListName: addressListName.trim() || 'ISP_BLACKLIST',
        customDriver: vendor === 'custom' ? customDriver : undefined,
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save firewall device.');
    }
  };

  const vendorSpec = FIREWALL_VENDOR_ADAPTERS[vendor];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fw-device-modal-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#070b15] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/90 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h3 id="fw-device-modal-title" className="text-base font-bold text-white">
                {editingDevice ? `Edit Firewall · ${editingDevice.name}` : 'Add Firewall Device'}
              </h3>
              <p className="text-xs text-slate-400">
                Register any hardware or software firewall appliance with automatic or custom driver mapping.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition hover:border-slate-700 hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {formError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
                {formError}
              </div>
            )}

            {/* Identity */}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Device Name</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Core-Edge-FW-01"
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Device Role</span>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="DDoS-Scrubber-02 / BDIX Edge"
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {/* Vendor Preset Selector */}
            <div className="space-y-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Vendor / Brand Preset</span>
                <select
                  value={vendor}
                  onChange={(e) => handleVendorChange(e.target.value as FirewallVendorId)}
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {VENDOR_LIST.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-xs text-slate-400">{vendorSpec.description}</p>
            </div>

            {/* Connection Mode */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300">Connection Mode</span>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setConnectionMode('local_bridge')}
                  className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    connectionMode === 'local_bridge'
                      ? 'border-amber-400/70 bg-amber-500/10 text-white'
                      : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">Via Local Bridge Agent</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Recommended · Reaches private LAN IPs (192.168.x.x / 10.x.x.x) safely through Cloudflare Tunnel.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setConnectionMode('direct_rest')}
                  className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    connectionMode === 'direct_rest'
                      ? 'border-amber-400/70 bg-amber-500/10 text-white'
                      : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">Direct REST API</div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Connect directly to a public HTTPS management endpoint exposed on a static IP or FQDN.
                  </div>
                </button>
              </div>
            </div>

            {/* Host / Port / Target Address List */}
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-medium text-slate-300">Management Host / Local IP</span>
                <input
                  type="text"
                  required
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="192.168.10.1"
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Port</span>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  required
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  placeholder="443"
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm tabular-nums text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {connectionMode === 'direct_rest' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Public Direct HTTPS API Base URL</span>
                <input
                  type="url"
                  value={directApiBaseUrl}
                  onChange={(e) => setDirectApiBaseUrl(e.target.value)}
                  placeholder="https://fw-edge.yourisp.net:8443"
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Target Address-List / Block Group Name</span>
              <input
                type="text"
                required
                value={addressListName}
                onChange={(e) => setAddressListName(e.target.value)}
                placeholder="ISP_BLACKLIST or ddos-drop-list"
                className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            {/* Dynamic Authentication Section */}
            <div className="space-y-4 border-t border-slate-800/80 pt-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                  <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                  <span>Authentication Credentials</span>
                </span>
                {editingDevice?.credentialsSummary.configured && (
                  <span className="font-mono text-[11px] text-emerald-300">
                    Stored ({editingDevice.credentialsSummary.maskedHint}) · Leave blank to keep
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {AUTH_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAuthType(opt.value)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition whitespace-nowrap cursor-pointer ${
                      authType === opt.value
                        ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                        : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {authType === 'bearer_token' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Bearer API Token</span>
                  <input
                    type="password"
                    value={bearerToken}
                    onChange={(e) => setBearerToken(e.target.value)}
                    placeholder={editingDevice ? 'Leave blank to retain stored token' : 'Enter REST API Bearer Token'}
                    className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </label>
              )}

              {authType === 'api_key_secret' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">API Key</span>
                    <input
                      type="text"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="OPNsense / pfSense API Key"
                      className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">API Secret</span>
                    <input
                      type="password"
                      value={apiSecret}
                      onChange={(e) => setApiSecret(e.target.value)}
                      placeholder="API Secret"
                      className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {authType === 'basic_auth' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Username</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="noc-api-user"
                      className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Password</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="API Password"
                      className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {authType === 'ssh_credentials' && (
                <div className="space-y-3">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1.5">
                      <span className="text-xs font-medium text-slate-300">SSH Username</span>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="noc-ssh"
                        className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs font-medium text-slate-300">SSH Password (Optional if using Key)</span>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="SSH Password"
                        className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">SSH Private Key (PEM / ED25519)</span>
                    <textarea
                      rows={3}
                      value={sshPrivateKey}
                      onChange={(e) => setSshPrivateKey(e.target.value)}
                      placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                      className="w-full rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2 font-mono text-xs text-slate-200 placeholder-slate-600 focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Custom Driver Mapping (Shown when Custom / Other Brand is selected) */}
            {vendor === 'custom' && (
              <div className="space-y-4 rounded-2xl border border-cyan-500/30 bg-cyan-950/15 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-200">
                    <Code2 className="h-4 w-4" />
                    <span>Custom Brand Driver Mapping</span>
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-800 bg-[#070b15] p-0.5">
                    <button
                      type="button"
                      onClick={() => setCustomDriver((prev) => ({ ...prev, mode: 'rest' }))}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        customDriver.mode === 'rest' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      REST Webhook
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomDriver((prev) => ({ ...prev, mode: 'ssh' }))}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        customDriver.mode === 'ssh' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      SSH / CLI Template
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Available placeholders: <code className="text-cyan-300">{'{{IP}}'}</code>,{' '}
                  <code className="text-cyan-300">{'{{LIST}}'}</code>,{' '}
                  <code className="text-cyan-300">{'{{HOST}}'}</code>,{' '}
                  <code className="text-cyan-300">{'{{PORT}}'}</code>.
                </p>

                {customDriver.mode === 'rest' ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-4">
                      <label className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">HTTP Method</span>
                        <select
                          value={customDriver.httpMethod}
                          onChange={(e) =>
                            setCustomDriver((prev) => ({
                              ...prev,
                              httpMethod: e.target.value === 'PUT' ? 'PUT' : 'POST',
                            }))
                          }
                          className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                        >
                          <option value="POST">POST</option>
                          <option value="PUT">PUT</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-3">
                        <span className="text-[11px] font-medium text-slate-300">Block API Endpoint URL</span>
                        <input
                          type="text"
                          value={customDriver.blockEndpointUrl}
                          onChange={(e) =>
                            setCustomDriver((prev) => ({ ...prev, blockEndpointUrl: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">Unblock API Endpoint URL</span>
                      <input
                        type="text"
                        value={customDriver.unblockEndpointUrl}
                        onChange={(e) =>
                          setCustomDriver((prev) => ({ ...prev, unblockEndpointUrl: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">JSON Payload Template</span>
                      <textarea
                        rows={4}
                        value={customDriver.jsonPayloadTemplate}
                        onChange={(e) =>
                          setCustomDriver((prev) => ({ ...prev, jsonPayloadTemplate: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-cyan-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">CLI / SSH Block Command Template</span>
                      <input
                        type="text"
                        value={customDriver.cliBlockTemplate}
                        onChange={(e) =>
                          setCustomDriver((prev) => ({ ...prev, cliBlockTemplate: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-cyan-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-slate-300">CLI / SSH Unblock Command Template</span>
                      <input
                        type="text"
                        value={customDriver.cliUnblockTemplate}
                        onChange={(e) =>
                          setCustomDriver((prev) => ({ ...prev, cliUnblockTemplate: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2 font-mono text-xs text-cyan-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Compiled Adapter Preview */}
            <div className="rounded-xl border border-slate-800/90 bg-[#050811] p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                  <Terminal className="h-3.5 w-3.5 text-amber-300" />
                  <span>Compiled Block Command Preview (Sample IP: 45.133.1.84)</span>
                </span>
                <span className="font-mono text-slate-400">{liveDriverPreview.transport}</span>
              </div>
              <div className="overflow-x-auto rounded-lg bg-[#0b1120] px-3 py-2 font-mono text-xs text-amber-200">
                {liveDriverPreview.endpointOrCommand}
              </div>
              {liveDriverPreview.payload && (
                <pre className="overflow-x-auto rounded-lg bg-[#0b1120] px-3 py-2 font-mono text-[11px] text-slate-300">
                  {liveDriverPreview.payload}
                </pre>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-[#060a14] px-6 py-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              <span>Secrets stay masked server-side &amp; are never exposed to the browser.</span>
            </span>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Server className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : editingDevice ? 'Save Changes' : 'Add Firewall'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
