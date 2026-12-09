import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Crosshair, Loader2, MapPin, Navigation, UserPlus, X } from 'lucide-react';
import { ispApi } from '../api/client';
import {
  ConnectionRequest,
  ConnectionType,
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  Subscriber,
} from '../types';
import {
  DHAKA_DEFAULT_CENTER,
  formatDistanceMeters,
  getSplitterPortStats,
  haversineMeters,
  isValidLatLng,
  rankSplittersByDistance,
} from '../utils/geo';
import { MiniGpsMapPicker } from './MiniGpsMapPicker';

interface SubscriberModalProps {
  open: boolean;
  token: string;
  routers: MikrotikRouter[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers?: Subscriber[];
  packages?: PackagePlan[];
  prefillRequest?: ConnectionRequest | null;
  editingSubscriber?: Subscriber | null;
  engineerOnly?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  onPreviewSave?: (payload: Record<string, unknown>, editing?: Subscriber | null) => string;
}

export const SubscriberModal: React.FC<SubscriberModalProps> = ({
  open,
  token,
  routers,
  olts,
  splitters,
  subscribers = [],
  packages = [],
  prefillRequest = null,
  editingSubscriber,
  engineerOnly = false,
  onClose,
  onSaved,
  onPreviewSave,
}) => {
  const [userId, setUserId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [connectionType, setConnectionType] = useState<ConnectionType>('PPPoE');
  const [speedMbps, setSpeedMbps] = useState('40');
  const [packageName, setPackageName] = useState('Alo 40 Mbps PPPoE');
  const [monthlyFee, setMonthlyFee] = useState('800');
  const [billingDay, setBillingDay] = useState('5');
  const [mikrotikId, setMikrotikId] = useState(routers[0]?.id || '');
  const [pppoeUsername, setPppoeUsername] = useState('');
  const [staticIp, setStaticIp] = useState('');
  const [realPublicIp, setRealPublicIp] = useState('');
  const [vipPostpaid, setVipPostpaid] = useState(false);
  const [vlanId, setVlanId] = useState('105');
  const [oltId, setOltId] = useState(olts[0]?.id || '');
  const [splitterId, setSplitterId] = useState(splitters[0]?.id || '');
  const [splitterPort, setSplitterPort] = useState('1');
  const [onuMac, setOnuMac] = useState('E0:67:B3:22:41:09');
  const [onuModel, setOnuModel] = useState('VSOL V2801SG');
  const [onuRxDbm, setOnuRxDbm] = useState('-19.2');
  const [oltToSplitterMeters, setOltToSplitterMeters] = useState('1250');
  const [splitterToOnuMeters, setSplitterToOnuMeters] = useState('340');
  const [latitude, setLatitude] = useState(String(DHAKA_DEFAULT_CENTER.lat));
  const [longitude, setLongitude] = useState(String(DHAKA_DEFAULT_CENTER.lng));
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [pin, setPin] = useState('1234');
  const [autoDeductStock, setAutoDeductStock] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setGpsStatus('');
    if (editingSubscriber) {
      const assignedSpl = splitters.find((s) => s.id === editingSubscriber.splitterId);
      setUserId(editingSubscriber.userId);
      setFullName(editingSubscriber.fullName);
      setPhone(editingSubscriber.phone);
      setAddress(editingSubscriber.address);
      setConnectionType(editingSubscriber.connectionType);
      setSpeedMbps(String(editingSubscriber.speedMbps));
      setPackageName(editingSubscriber.packageName);
      setMonthlyFee(String(editingSubscriber.monthlyFee));
      setBillingDay(String(editingSubscriber.billingDay));
      setMikrotikId(editingSubscriber.mikrotikId);
      setPppoeUsername(editingSubscriber.pppoeUsername);
      setStaticIp(editingSubscriber.staticIp);
      setRealPublicIp(editingSubscriber.realPublicIp || '');
      setVipPostpaid(Boolean(editingSubscriber.vipPostpaid));
      setVlanId(String(editingSubscriber.vlanId || 105));
      setOltId(editingSubscriber.oltId);
      setSplitterId(editingSubscriber.splitterId);
      setSplitterPort(String(editingSubscriber.splitterPort));
      setOnuMac(editingSubscriber.onuMac);
      setOnuModel(editingSubscriber.onuModel);
      setOnuRxDbm(String(editingSubscriber.onuRxDbm));
      setOltToSplitterMeters(String(editingSubscriber.oltToSplitterMeters || 1250));
      setSplitterToOnuMeters(String(editingSubscriber.splitterToOnuMeters || 340));
      setLatitude(
        String(
          editingSubscriber.latitude ??
            assignedSpl?.latitude ??
            DHAKA_DEFAULT_CENTER.lat
        )
      );
      setLongitude(
        String(
          editingSubscriber.longitude ??
            assignedSpl?.longitude ??
            DHAKA_DEFAULT_CENTER.lng
        )
      );
      setPin('');
    } else {
      const ranked = rankSplittersByDistance(
        splitters,
        subscribers,
        DHAKA_DEFAULT_CENTER.lat,
        DHAKA_DEFAULT_CENTER.lng
      );
      const firstOpen = ranked.find((r) => !r.stats.isFull) || ranked[0];
      const defSpl = firstOpen?.splitter || splitters[0];
      const defPkg = packages[2] || packages[0];
      const initialLat = defSpl ? Number((defSpl.latitude + 0.0014).toFixed(6)) : DHAKA_DEFAULT_CENTER.lat;
      const initialLng = defSpl ? Number((defSpl.longitude + 0.0014).toFixed(6)) : DHAKA_DEFAULT_CENTER.lng;
      const initialDropGps = defSpl
        ? Math.max(40, Math.round(haversineMeters(initialLat, initialLng, defSpl.latitude, defSpl.longitude) * 1.18))
        : 240;

      setUserId('');
      setFullName(prefillRequest?.fullName || '');
      setPhone(prefillRequest?.phone || '017');
      setAddress(prefillRequest?.address || '');
      setConnectionType(prefillRequest?.connectionType || defPkg?.connectionType || 'PPPoE');
      setSpeedMbps(String(prefillRequest?.speedMbps || defPkg?.speedMbps || 40));
      setPackageName(prefillRequest?.packageName || defPkg?.name || 'Alo 40 Mbps PPPoE');
      setMonthlyFee(String(prefillRequest?.monthlyFee || defPkg?.monthlyFee || 800));
      setBillingDay('5');
      setMikrotikId(routers[0]?.id || '');
      setPppoeUsername('');
      setStaticIp('');
      setRealPublicIp('');
      setVipPostpaid(false);
      setVlanId('105');
      setOltId(defSpl?.oltId || olts[0]?.id || '');
      setSplitterId(defSpl?.id || '');
      const autoPopRouter =
        (defSpl?.popId &&
          (routers.find((r) => r.popId === defSpl.popId && r.status === 'Connected' && r.routerRole !== 'Failover NAS') ||
            routers.find((r) => r.popId === defSpl.popId))) ||
        (defSpl?.oltId &&
          routers.find((r) => r.id === olts.find((o) => o.id === defSpl.oltId)?.uplinkRouterId)) ||
        routers[0];
      setMikrotikId(autoPopRouter?.id || '');
      setSplitterPort(String(firstOpen?.stats.freePorts[0] ?? 1));
      setOnuMac('E0:67:B3:22:41:09');
      setOnuModel('VSOL V2801SG');
      setOnuRxDbm('-19.2');
      setOltToSplitterMeters(String(defSpl ? Math.round(defSpl.trunkDistanceKm * 1000) : 1250));
      setSplitterToOnuMeters(String(initialDropGps));
      setLatitude(String(initialLat));
      setLongitude(String(initialLng));
      setPin('1234');
    }
  }, [open, editingSubscriber, prefillRequest, routers, olts, splitters, subscribers, packages]);

  const parsedLat = Number(latitude);
  const parsedLng = Number(longitude);
  const validGps = isValidLatLng(parsedLat, parsedLng);

  // Rank all splitters by Haversine distance from customer's Lat/Long
  const rankedSplitters = useMemo(
    () =>
      rankSplittersByDistance(
        splitters,
        subscribers,
        validGps ? parsedLat : DHAKA_DEFAULT_CENTER.lat,
        validGps ? parsedLng : DHAKA_DEFAULT_CENTER.lng,
        editingSubscriber?.id
      ),
    [splitters, subscribers, parsedLat, parsedLng, validGps, editingSubscriber?.id]
  );

  const selectedRanked = useMemo(
    () => rankedSplitters.find((r) => r.splitter.id === splitterId) || rankedSplitters[0] || null,
    [rankedSplitters, splitterId]
  );

  const selectedSplitter = selectedRanked?.splitter || null;
  const selectedStats = useMemo(
    () =>
      selectedSplitter
        ? getSplitterPortStats(selectedSplitter, subscribers, editingSubscriber?.id)
        : null,
    [selectedSplitter, subscribers, editingSubscriber?.id]
  );

  const straightLineGpsMeters = useMemo(() => {
    if (!validGps || !selectedSplitter) return 0;
    return haversineMeters(parsedLat, parsedLng, selectedSplitter.latitude, selectedSplitter.longitude);
  }, [validGps, parsedLat, parsedLng, selectedSplitter]);

  const miniMapMarkers = useMemo(
    () =>
      rankedSplitters.map((r) => ({
        id: r.splitter.id,
        label: `${r.splitter.code} (${r.stats.freeCount}/${r.stats.totalPorts})`,
        sublabel: `${r.splitter.name} · ${formatDistanceMeters(r.distanceMeters)} away · ${r.stats.freeCount}/${r.stats.totalPorts} Ports Free`,
        lat: r.splitter.latitude,
        lng: r.splitter.longitude,
        selected: r.splitter.id === splitterId,
        full: r.stats.isFull,
        kind: 'splitter' as const,
      })),
    [rankedSplitters, splitterId]
  );

  if (!open) return null;

  const totalMeters = (Number(oltToSplitterMeters) || 0) + (Number(splitterToOnuMeters) || 0);
  const numericPort = Number(splitterPort);
  const portOccupant = selectedStats?.occupiedByPort.get(numericPort);
  const isPortInvalid =
    Boolean(selectedStats?.isFull) ||
    !selectedStats ||
    numericPort < 1 ||
    numericPort > selectedStats.totalPorts ||
    Boolean(portOccupant);

  function resolveRouterForSplitter(sp: OpticalSplitter): MikrotikRouter | undefined {
    const parentOlt = olts.find((o) => o.id === sp.oltId);
    const popId = sp.popId || parentOlt?.popId;
    if (popId) {
      const popPrimary = routers.find(
        (r) => r.popId === popId && r.status === 'Connected' && r.routerRole !== 'Failover NAS'
      );
      if (popPrimary) return popPrimary;
      const popAny = routers.find((r) => r.popId === popId);
      if (popAny) return popAny;
    }
    if (parentOlt?.uplinkRouterId) {
      const uplink = routers.find((r) => r.id === parentOlt.uplinkRouterId);
      if (uplink) return uplink;
    }
    return routers[0];
  }

  function handleSelectSplitter(nextId: string) {
    setSplitterId(nextId);
    const found = rankedSplitters.find((r) => r.splitter.id === nextId);
    if (found) {
      setOltId(found.splitter.oltId);
      const popRouter = resolveRouterForSplitter(found.splitter);
      if (popRouter) setMikrotikId(popRouter.id);
      setOltToSplitterMeters(String(Math.round(found.splitter.trunkDistanceKm * 1000)));
      if (validGps) {
        const estDrop = Math.max(35, Math.round(found.distanceMeters * 1.18));
        setSplitterToOnuMeters(String(estDrop));
      }
      if (found.stats.freePorts.length > 0) {
        setSplitterPort(String(found.stats.freePorts[0]));
      }
    }
  }

  function handlePinChange(nextLat: number, nextLng: number) {
    setLatitude(String(nextLat));
    setLongitude(String(nextLng));
    setGpsStatus(`Pin updated: ${nextLat.toFixed(6)}, ${nextLng.toFixed(6)}`);
    if (!editingSubscriber && splitters.length > 0) {
      const nextRanked = rankSplittersByDistance(splitters, subscribers, nextLat, nextLng);
      const nearestAvailable = nextRanked.find((r) => !r.stats.isFull);
      if (nearestAvailable) {
        setSplitterId(nearestAvailable.splitter.id);
        setOltId(nearestAvailable.splitter.oltId);
        const popRouter = resolveRouterForSplitter(nearestAvailable.splitter);
        if (popRouter) setMikrotikId(popRouter.id);
        setOltToSplitterMeters(String(Math.round(nearestAvailable.splitter.trunkDistanceKm * 1000)));
        setSplitterToOnuMeters(String(Math.max(35, Math.round(nearestAvailable.distanceMeters * 1.18))));
        if (nearestAvailable.stats.freePorts.length > 0) {
          setSplitterPort(String(nearestAvailable.stats.freePorts[0]));
        }
      }
    } else if (selectedSplitter) {
      const dist = haversineMeters(nextLat, nextLng, selectedSplitter.latitude, selectedSplitter.longitude);
      setSplitterToOnuMeters(String(Math.max(35, Math.round(dist * 1.18))));
    }
  }

  function handleAutoDetectGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser. Drop a pin on the map instead.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Acquiring GPS satellite lock...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy || 0);
        handlePinChange(lat, lng);
        setGpsStatus(`GPS locked (±${acc}m accuracy) · Nearest splitter auto-sorted.`);
        setGpsLoading(false);
      },
      (err) => {
        setGpsStatus(
          err.code === 1
            ? 'GPS permission denied. Allow location access or drag the pin on the map.'
            : 'Unable to acquire GPS fix. Click or drag the map pin manually.'
        );
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!validGps) {
      setError('Enter valid Customer Home GPS Latitude and Longitude coordinates.');
      return;
    }
    if (selectedStats?.isFull) {
      setError(
        `Splitter ${selectedSplitter?.code} is at full capacity (${selectedStats.occupiedCount}/${selectedStats.totalPorts} ports used). Choose a splitter with free ports.`
      );
      return;
    }
    if (portOccupant) {
      setError(
        `Port #${numericPort} on ${selectedSplitter?.code} is already assigned to ${portOccupant.userId}. Select a free port.`
      );
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        userId: userId.trim().toUpperCase(),
        fullName: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        connectionType,
        speedMbps: Number(speedMbps),
        packageName: packageName.trim(),
        monthlyFee: Number(monthlyFee),
        billingDay: Number(billingDay),
        mikrotikId,
        pppoeUsername: pppoeUsername.trim(),
        staticIp: staticIp.trim(),
        realPublicIp: realPublicIp.trim(),
        nat1to1Enabled: Boolean(realPublicIp.trim()),
        vipPostpaid,
        vlanId: Number(vlanId),
        oltId: selectedSplitter?.oltId || oltId,
        splitterId,
        splitterPort: Number(splitterPort),
        onuMac: onuMac.trim(),
        onuModel: onuModel.trim(),
        onuRxDbm: Number(onuRxDbm),
        oltToSplitterMeters: Number(oltToSplitterMeters),
        splitterToOnuMeters: Number(splitterToOnuMeters),
        fiberDistanceKm: Number((totalMeters / 1000).toFixed(2)),
        latitude: parsedLat,
        longitude: parsedLng,
        pin: pin.trim(),
        autoDeductStock: !editingSubscriber && autoDeductStock,
      };

      if (!token && onPreviewSave) {
        const previewMsg = onPreviewSave(payload, editingSubscriber);
        onSaved(previewMsg);
      } else if (editingSubscriber) {
        await ispApi.updateSubscriber(token, editingSubscriber.id, payload);
        onSaved(`Subscriber ${editingSubscriber.userId} updated & GPS coordinates synced.`);
      } else {
        const res = await ispApi.createSubscriber(token, payload);
        onSaved(res.syncMessage || `Created ${res.subscriber.userId}.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save subscriber.');
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    'mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="noc-card max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl text-slate-100">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800 bg-[#0d1526] px-6 py-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-cyan-400" />
            <h3 className="text-base font-bold text-slate-100">
              {editingSubscriber
                ? engineerOnly
                  ? `Field GPS, Splitter & Fiber Diagnostics — ${editingSubscriber.userId}`
                  : `Edit Subscriber — ${editingSubscriber.userId}`
                : 'Add Customer (GPS Mapping, Splitter Port & MikroTik Provisioning)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {!engineerOnly && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    User ID (blank = auto)
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editingSubscriber)}
                    value={userId}
                    onChange={(e) => setUserId(e.target.value.toUpperCase())}
                    placeholder="FC-1020"
                    className={`${inputCls} font-mono uppercase disabled:opacity-60`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Subscriber / Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Tariqul Islam"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Phone</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Installation Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House, Road, Block, Dhaka"
                    className={inputCls}
                  />
                </div>
              </div>

              {packages.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Package Preset
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const plan = packages.find((p) => p.id === e.target.value);
                      if (plan) {
                        setConnectionType(plan.connectionType);
                        setSpeedMbps(String(plan.speedMbps));
                        setPackageName(plan.name);
                        setMonthlyFee(String(plan.monthlyFee));
                      }
                    }}
                    className={inputCls}
                  >
                    <option value="">Select preset package or customize below...</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.speedMbps} Mbps · ৳{p.monthlyFee}/mo ({p.connectionType} · {p.contentionRatio})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Connection Type</label>
                  <select
                    value={connectionType}
                    onChange={(e) => {
                      const nextType = e.target.value as ConnectionType;
                      setConnectionType(nextType);
                      setPackageName(`${speedMbps} Mbps ${nextType}`);
                    }}
                    className={inputCls}
                  >
                    <option value="PPPoE">PPPoE</option>
                    <option value="Static">Static IP</option>
                    <option value="Corporate">Corporate</option>
                    <option value="Home">Home</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Speed (Mbps)</label>
                  <input
                    type="number"
                    min={5}
                    max={10000}
                    required
                    value={speedMbps}
                    onChange={(e) => {
                      setSpeedMbps(e.target.value);
                      setPackageName(`${e.target.value} Mbps ${connectionType}`);
                    }}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Monthly Bill (৳)</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Bill Date (Day)</label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    required
                    value={billingDay}
                    onChange={(e) => setBillingDay(e.target.value)}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    POP MikroTik Router (Auto-Routed)
                  </label>
                  <select
                    value={mikrotikId}
                    onChange={(e) => setMikrotikId(e.target.value)}
                    className={inputCls}
                  >
                    {routers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {r.zone} {r.connectionMode === 'wireguard' ? `[WG ${r.wireguardTunnelIp || r.host}]` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">PPPoE Username</label>
                  <input
                    type="text"
                    value={pppoeUsername}
                    onChange={(e) => setPppoeUsername(e.target.value)}
                    placeholder="auto if blank"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">VLAN ID</label>
                  <input
                    type="number"
                    min={1}
                    max={4094}
                    value={vlanId}
                    onChange={(e) => setVlanId(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Static / Real IP (1:1 NAT)</label>
                  <input
                    type="text"
                    value={realPublicIp || staticIp}
                    onChange={(e) => {
                      setRealPublicIp(e.target.value);
                      setStaticIp(e.target.value);
                    }}
                    placeholder="103.145.121.45"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vipPostpaid}
                      onChange={(e) => setVipPostpaid(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                    <span>VIP Postpaid Protection (Never Auto-Disconnect on Monthly Expiry)</span>
                  </label>
                </div>
              </div>
            </>
          )}

          {/* Customer Home GPS Location & Mini Map Pin-Dropper */}
          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Customer Home GPS Coordinates (Lat / Long)</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Capture exact premises coordinates or drop the map pin to auto-rank nearest Splitter Boxes
                </p>
              </div>
              <button
                type="button"
                onClick={handleAutoDetectGps}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-60 whitespace-nowrap"
              >
                {gpsLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Crosshair className="h-3.5 w-3.5" />
                )}
                <span>Auto-Detect My Current GPS Location</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-400">Home Latitude</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="23.810300"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Home Longitude</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="90.412500"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div className="flex flex-col justify-end">
                <div className="rounded-lg border border-slate-800 bg-[#0d1526] px-3 py-2 text-[11px]">
                  <div className="text-slate-400">GPS Distance to Splitter</div>
                  <div className="font-mono font-bold text-cyan-300 tabular-nums">
                    {selectedSplitter ? `${formatDistanceMeters(straightLineGpsMeters)} (straight-line)` : 'Select splitter'}
                  </div>
                </div>
              </div>
            </div>

            {gpsStatus && (
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                <Navigation className="h-3 w-3 shrink-0" />
                <span>{gpsStatus}</span>
              </div>
            )}

            <MiniGpsMapPicker
              latitude={parsedLat}
              longitude={parsedLng}
              onChange={handlePinChange}
              pinLabel={userId || fullName || 'Customer Home'}
              pinColor="#22d3ee"
              heightClass="h-52"
              referenceMarkers={miniMapMarkers}
              onSelectReference={(refId) => handleSelectSplitter(refId)}
              connectToRefId={splitterId}
            />
          </div>

          {/* Nearest Splitter Box Selector, Physical Port Assignment & OTDR Fiber Length */}
          <div className="space-y-4 rounded-lg border border-slate-800 bg-[#090f1d] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-cyan-300">
                Connected Splitter Box (Sorted by Nearest GPS Distance) & Port Assignment
              </div>
              <div className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                OTDR Total: {totalMeters.toLocaleString()}m ({(totalMeters / 1000).toFixed(2)} km)
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="block text-xs font-medium text-slate-400">
                  Select Connected Splitter Box (Nearest First)
                </label>
                <select
                  value={splitterId}
                  onChange={(e) => handleSelectSplitter(e.target.value)}
                  className={`${inputCls} font-mono`}
                >
                  {rankedSplitters.map(({ splitter: sp, distanceMeters, stats }) => (
                    <option
                      key={sp.id}
                      value={sp.id}
                      disabled={stats.isFull && sp.id !== editingSubscriber?.splitterId}
                    >
                      {sp.code} [{sp.ratio}] — {formatDistanceMeters(distanceMeters)} away —{' '}
                      {stats.isFull
                        ? `FULL (0/${stats.totalPorts} Ports Free)`
                        : `${stats.freeCount}/${stats.totalPorts} Ports Free`}{' '}
                      · {sp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-400">
                  Splitter Port (1–{selectedStats?.totalPorts || 16})
                </label>
                <select
                  value={splitterPort}
                  onChange={(e) => setSplitterPort(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                >
                  {selectedStats &&
                    Array.from({ length: selectedStats.totalPorts }, (_, idx) => idx + 1).map((portNum) => {
                      const occ = selectedStats.occupiedByPort.get(portNum);
                      return (
                        <option key={portNum} value={portNum} disabled={Boolean(occ)}>
                          Port {portNum} {occ ? `— Used (${occ.userId})` : '— Free'}
                        </option>
                      );
                    })}
                </select>
              </div>
            </div>

            {/* Visual Port Map for Selected Splitter */}
            {selectedSplitter && selectedStats && (
              <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-slate-300">
                    {selectedSplitter.code} ({selectedSplitter.ratio}) · {selectedSplitter.ponPort} · Pole{' '}
                    {selectedSplitter.poleNumber}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      selectedStats.isFull
                        ? 'text-rose-400'
                        : selectedStats.freeCount <= 2
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {selectedStats.occupiedCount}/{selectedStats.totalPorts} Used · {selectedStats.freeCount} Free
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                  {Array.from({ length: selectedStats.totalPorts }, (_, idx) => idx + 1).map((portNum) => {
                    const occ = selectedStats.occupiedByPort.get(portNum);
                    const isPicked = numericPort === portNum && !occ;
                    return (
                      <button
                        key={portNum}
                        type="button"
                        disabled={Boolean(occ)}
                        onClick={() => setSplitterPort(String(portNum))}
                        title={occ ? `Occupied by ${occ.userId} (${occ.fullName})` : `Assign Port ${portNum}`}
                        className={`rounded-md border px-2 py-1 text-center font-mono text-[10px] font-semibold transition-colors tabular-nums ${
                          occ
                            ? 'cursor-not-allowed border-slate-800 bg-slate-900/90 text-slate-500'
                            : isPicked
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:border-cyan-400'
                        }`}
                      >
                        <div>P{portNum}</div>
                        <div className="truncate text-[9px] font-normal">
                          {occ ? occ.userId : isPicked ? 'Selected' : 'Free'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedStats?.isFull && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  This splitter has reached its physical port limit ({selectedStats.totalPorts}/{selectedStats.totalPorts}). Pick another nearby splitter.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-400">ONU MAC / SN</label>
                <input
                  type="text"
                  value={onuMac}
                  onChange={(e) => setOnuMac(e.target.value.toUpperCase())}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Rx Laser (dBm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={onuRxDbm}
                  onChange={(e) => setOnuRxDbm(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">OLT→SPL (m)</label>
                <input
                  type="number"
                  min={50}
                  value={oltToSplitterMeters}
                  onChange={(e) => setOltToSplitterMeters(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-400">SPL→ONU (m)</label>
                  {selectedSplitter && validGps && (
                    <button
                      type="button"
                      onClick={() =>
                        setSplitterToOnuMeters(
                          String(Math.max(35, Math.round(straightLineGpsMeters * 1.18)))
                        )
                      }
                      className="font-mono text-[10px] text-cyan-400 hover:underline"
                      title="Estimate OTDR drop fiber length from GPS distance (+18% pole slack)"
                    >
                      Sync GPS
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min={10}
                  value={splitterToOnuMeters}
                  onChange={(e) => setSplitterToOnuMeters(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>

            {!engineerOnly && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-400">Parent OLT (Auto from Splitter)</label>
                  <select
                    value={selectedSplitter?.oltId || oltId}
                    onChange={(e) => setOltId(e.target.value)}
                    className={inputCls}
                  >
                    {olts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.vendor})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400">Client Portal PIN</label>
                  <input
                    type="text"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder={editingSubscriber ? 'unchanged' : '1234'}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            )}
          </div>

          {!editingSubscriber && (
            <label className="flex items-start gap-2.5 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-3.5 py-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDeductStock}
                onChange={(e) => setAutoDeductStock(e.target.checked)}
                className="mt-0.5 rounded border-slate-600 bg-slate-900 text-cyan-500"
              />
              <span>
                <strong className="text-cyan-300">Auto-deduct Warehouse Stock:</strong> Deduct{' '}
                <span className="font-mono">1 ONU</span> +{' '}
                <span className="font-mono">{splitterToOnuMeters || 120}m</span> Drop Fiber Cable from active warehouse drum &amp; log in Engineer Stock Ledger.
              </span>
            </label>
          )}

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || isPortInvalid}
              className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {saving
                ? 'Provisioning...'
                : editingSubscriber
                  ? 'Save & Sync Changes'
                  : 'Create & Provision User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
