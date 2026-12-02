import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Cable,
  Crosshair,
  Edit3,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  UserPlus,
  Waypoints,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { FieldAsset, FieldAssetKind, OltDevice, OpticalSplitter, PortalRole, Subscriber } from '../types';
import {
  DHAKA_DEFAULT_CENTER,
  formatDistanceMeters,
  getOltCoords,
  getSplitterPortStats,
  getSubscriberCoords,
  haversineMeters,
  isValidLatLng,
} from '../utils/geo';
import { MiniGpsMapPicker, MiniMapReferenceMarker } from './MiniGpsMapPicker';

interface SplitterBoxManagerProps {
  mode?: 'box' | 'sq-location' | 'engineer';
  token: string;
  role: PortalRole;
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  fieldAssets?: FieldAsset[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenAuth?: () => void;
  onEditSubscriber?: (sub: Subscriber) => void;
  onOpenNewSubscriber?: () => void;
  onLocateOnMap?: (splitterId: string) => void;
  onLocateAssetOnMap?: (assetId: string) => void;
  onCreateFieldAsset?: (payload: Omit<FieldAsset, 'id' | 'updatedAt'>) => Promise<void> | void;
  onUpdateFieldAsset?: (id: string, payload: Partial<FieldAsset>) => Promise<void> | void;
  onDeleteFieldAsset?: (id: string) => Promise<void> | void;
  onOpenTjSplice?: (asset: FieldAsset) => void;
}

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none';

export const SplitterBoxManager: React.FC<SplitterBoxManagerProps> = ({
  mode = 'box',
  token,
  role,
  olts,
  splitters,
  subscribers,
  fieldAssets = [],
  onRefresh,
  onNotify,
  onOpenAuth,
  onEditSubscriber,
  onOpenNewSubscriber,
  onLocateOnMap,
  onLocateAssetOnMap,
  onCreateFieldAsset,
  onUpdateFieldAsset,
  onDeleteFieldAsset,
  onOpenTjSplice,
}) => {
  const canManage = role === 'system' || role === 'admin' || role === 'engineer';
  const canDelete = role === 'system' || role === 'admin';

  const [activeTab, setActiveTab] = useState<'splitters' | 'field-assets'>('splitters');
  const [selectedId, setSelectedId] = useState<string>(splitters[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingSplitter, setEditingSplitter] = useState<OpticalSplitter | null>(null);

  // TJ Box / Pole form state
  const [assetFormMode, setAssetFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingAsset, setEditingAsset] = useState<FieldAsset | null>(null);
  const [faKind, setFaKind] = useState<FieldAssetKind>('TJ Box');
  const [faCode, setFaCode] = useState('');
  const [faName, setFaName] = useState('');
  const [faOltId, setFaOltId] = useState(olts[0]?.id || '');
  const [faSplitterId, setFaSplitterId] = useState(splitters[0]?.id || '');
  const [faCoreCount, setFaCoreCount] = useState('24');
  const [faUsedCores, setFaUsedCores] = useState('12');
  const [faPoleOwner, setFaPoleOwner] = useState('DESCO');
  const [faAddress, setFaAddress] = useState('');
  const [faStatus, setFaStatus] = useState<FieldAsset['status']>('Healthy');
  const [faNotes, setFaNotes] = useState('');
  const [faLat, setFaLat] = useState(String(DHAKA_DEFAULT_CENTER.lat));
  const [faLng, setFaLng] = useState(String(DHAKA_DEFAULT_CENTER.lng));
  const [faGpsLoading, setFaGpsLoading] = useState(false);
  const [faGpsStatus, setFaGpsStatus] = useState('');
  const [faFormError, setFaFormError] = useState('');
  const [faSaving, setFaSaving] = useState(false);

  // Form fields
  const [spCode, setSpCode] = useState('');
  const [spName, setSpName] = useState('');
  const [spOltId, setSpOltId] = useState(olts[0]?.id || '');
  const [spPonPort, setSpPonPort] = useState('GPON 0/1');
  const [spRatio, setSpRatio] = useState<'1:8' | '1:16' | '1:32'>('1:8');
  const [spTrunkKm, setSpTrunkKm] = useState('1.25');
  const [spAddress, setSpAddress] = useState('');
  const [spPole, setSpPole] = useState('');
  const [spNotes, setSpNotes] = useState('');
  const [spLat, setSpLat] = useState(String(DHAKA_DEFAULT_CENTER.lat));
  const [spLng, setSpLng] = useState(String(DHAKA_DEFAULT_CENTER.lng));
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredSplitters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return splitters;
    return splitters.filter(
      (sp) =>
        sp.code.toLowerCase().includes(q) ||
        sp.name.toLowerCase().includes(q) ||
        sp.poleNumber.toLowerCase().includes(q) ||
        sp.locationAddress.toLowerCase().includes(q) ||
        sp.ponPort.toLowerCase().includes(q)
    );
  }, [splitters, searchQuery]);

  const currentSplitter =
    splitters.find((sp) => sp.id === selectedId) || filteredSplitters[0] || splitters[0] || null;

  const currentStats = useMemo(
    () => (currentSplitter ? getSplitterPortStats(currentSplitter, subscribers) : null),
    [currentSplitter, subscribers]
  );

  const currentOlt = useMemo(
    () => (currentSplitter ? olts.find((o) => o.id === currentSplitter.oltId) || null : null),
    [currentSplitter, olts]
  );

  const connectedSubs = useMemo(() => {
    if (!currentSplitter) return [];
    return subscribers
      .filter((s) => s.splitterId === currentSplitter.id)
      .sort((a, b) => a.splitterPort - b.splitterPort);
  }, [currentSplitter, subscribers]);

  const formLatNum = Number(spLat);
  const formLngNum = Number(spLng);
  const formParentOlt = useMemo(
    () => olts.find((o) => o.id === spOltId) || olts[0] || null,
    [olts, spOltId]
  );
  const formOltStraightMeters = useMemo(() => {
    if (!formParentOlt || !isValidLatLng(formLatNum, formLngNum)) return null;
    const oltCoords = getOltCoords(formParentOlt, 0);
    return haversineMeters(oltCoords.lat, oltCoords.lng, formLatNum, formLngNum);
  }, [formParentOlt, formLatNum, formLngNum]);

  const mapRefMarkers = useMemo<MiniMapReferenceMarker[]>(() => {
    const items: MiniMapReferenceMarker[] = olts.map((o, idx) => {
      const c = getOltCoords(o, idx);
      return {
        id: `olt:${o.id}`,
        label: o.vendor + ' OLT',
        sublabel: `${o.name} (${o.ipAddress})`,
        lat: c.lat,
        lng: c.lng,
        selected: o.id === spOltId,
        kind: 'olt',
      };
    });
    splitters.forEach((sp) => {
      if (editingSplitter && sp.id === editingSplitter.id) return;
      if (!isValidLatLng(sp.latitude, sp.longitude)) return;
      const stats = getSplitterPortStats(sp, subscribers);
      items.push({
        id: `spl:${sp.id}`,
        label: `${sp.code} (${stats.used}/${stats.total})`,
        sublabel: `${sp.name} · Pole ${sp.poleNumber}`,
        lat: sp.latitude,
        lng: sp.longitude,
        full: stats.isFull,
        kind: 'splitter',
      });
    });
    return items;
  }, [olts, splitters, subscribers, spOltId, editingSplitter]);

  function openCreateForm() {
    setFormError('');
    setGpsStatus('');
    setEditingSplitter(null);
    const defaultOlt = olts[0];
    const defaultCoord = defaultOlt ? getOltCoords(defaultOlt, 0) : DHAKA_DEFAULT_CENTER;
    setSpCode(`SPL-BOX-${String(splitters.length + 1).padStart(2, '0')}`);
    setSpName('');
    setSpOltId(defaultOlt?.id || '');
    setSpPonPort('GPON 0/1');
    setSpRatio('1:8');
    setSpTrunkKm('1.20');
    setSpAddress('');
    setSpPole('DESCO-P');
    setSpNotes('');
    setSpLat(Number((defaultCoord.lat + 0.0045).toFixed(6)).toString());
    setSpLng(Number((defaultCoord.lng + 0.0035).toFixed(6)).toString());
    setFormMode('create');
  }

  function openEditForm(sp: OpticalSplitter) {
    setFormError('');
    setGpsStatus('');
    setEditingSplitter(sp);
    setSpCode(sp.code);
    setSpName(sp.name);
    setSpOltId(sp.oltId);
    setSpPonPort(sp.ponPort);
    setSpRatio(sp.ratio);
    setSpTrunkKm(String(sp.trunkDistanceKm));
    setSpAddress(sp.locationAddress);
    setSpPole(sp.poleNumber);
    setSpNotes(sp.notes || '');
    setSpLat(String(sp.latitude));
    setSpLng(String(sp.longitude));
    setFormMode('edit');
  }

  function handleDetectGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Browser GPS geolocation is unavailable.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Acquiring GPS fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setSpLat(String(lat));
        setSpLng(String(lng));
        setGpsStatus(`GPS captured (±${Math.round(pos.coords.accuracy)}m)`);
        setGpsLoading(false);
      },
      (err) => {
        setGpsStatus(
          err.code === 1
            ? 'Location permission denied. Click map or drag pin instead.'
            : 'Unable to lock GPS. Click map to place splitter pin.'
        );
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }

  async function handleSaveSplitter(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!isValidLatLng(formLatNum, formLngNum)) {
      setFormError('Enter valid GPS Latitude (-90 to 90) and Longitude (-180 to 180).');
      return;
    }

    const nextTotalPorts = spRatio === '1:8' ? 8 : spRatio === '1:16' ? 16 : 32;
    if (editingSplitter) {
      const assigned = subscribers.filter((s) => s.splitterId === editingSplitter.id);
      const maxPort = assigned.reduce((m, s) => Math.max(m, s.splitterPort), 0);
      if (assigned.length > nextTotalPorts || maxPort > nextTotalPorts) {
        setFormError(
          `Cannot shrink split ratio to ${spRatio}: ${assigned.length} subscriber(s) assigned (highest port #${maxPort}). Reassign clients first.`
        );
        return;
      }
    }

    if (!token) {
      onNotify('Preview mode active — sign in as System, Admin, or Engineer to save Splitter Box changes.');
      onOpenAuth?.();
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: spCode.trim().toUpperCase(),
        name: spName.trim(),
        oltId: spOltId,
        ponPort: spPonPort.trim(),
        ratio: spRatio,
        trunkDistanceKm: Math.max(0.05, Number(spTrunkKm) || 0.5),
        locationAddress: spAddress.trim(),
        poleNumber: spPole.trim(),
        latitude: Number(formLatNum.toFixed(6)),
        longitude: Number(formLngNum.toFixed(6)),
        notes: spNotes.trim(),
      };

      if (formMode === 'edit' && editingSplitter) {
        const updated = await ispApi.updateSplitter(token, editingSplitter.id, payload);
        onNotify(`Splitter Box ${updated.code} (${updated.ratio}) updated with GPS ${updated.latitude.toFixed(5)}, ${updated.longitude.toFixed(5)}.`);
        setSelectedId(updated.id);
      } else {
        const created = await ispApi.addSplitter(token, payload);
        onNotify(`Splitter Box ${created.code} (${created.ratio}) registered at ${created.locationAddress}.`);
        setSelectedId(created.id);
      }

      setFormMode('closed');
      setEditingSplitter(null);
      onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save splitter box');
    } finally {
      setSaving(false);
    }
  }

  // --- TJ Box & Pole helpers ---
  const filteredFieldAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fieldAssets;
    return fieldAssets.filter(
      (fa) =>
        fa.code.toLowerCase().includes(q) ||
        fa.name.toLowerCase().includes(q) ||
        fa.kind.toLowerCase().includes(q) ||
        fa.address.toLowerCase().includes(q) ||
        (fa.poleOwner || '').toLowerCase().includes(q)
    );
  }, [fieldAssets, searchQuery]);

  const faLatNum = Number(faLat);
  const faLngNum = Number(faLng);

  const assetMapRefMarkers = useMemo<MiniMapReferenceMarker[]>(() => {
    const items: MiniMapReferenceMarker[] = [...mapRefMarkers];
    fieldAssets.forEach((fa) => {
      if (editingAsset && fa.id === editingAsset.id) return;
      if (!isValidLatLng(fa.latitude, fa.longitude)) return;
      items.push({
        id: `fa:${fa.id}`,
        label: fa.code,
        sublabel: `${fa.kind} · ${fa.name}`,
        lat: fa.latitude,
        lng: fa.longitude,
        kind: fa.kind === 'TJ Box' ? 'tj' : 'pole',
      });
    });
    return items;
  }, [mapRefMarkers, fieldAssets, editingAsset]);

  function openCreateAssetForm(defaultKind: FieldAssetKind = 'TJ Box') {
    setFaFormError('');
    setFaGpsStatus('');
    setEditingAsset(null);
    setFaKind(defaultKind);
    const nextNum = String(fieldAssets.length + 1).padStart(2, '0');
    setFaCode(defaultKind === 'TJ Box' ? `TJ-DHK-${nextNum}` : `POLE-DESCO-${410 + fieldAssets.length}`);
    setFaName('');
    setFaOltId(olts[0]?.id || '');
    setFaSplitterId(splitters[0]?.id || '');
    setFaCoreCount(defaultKind === 'TJ Box' ? '24' : '12');
    setFaUsedCores('6');
    setFaPoleOwner('DESCO');
    setFaAddress('');
    setFaStatus('Healthy');
    setFaNotes('');
    const refSpl = splitters[0];
    setFaLat(String(refSpl ? Number((refSpl.latitude + 0.0014).toFixed(6)) : DHAKA_DEFAULT_CENTER.lat));
    setFaLng(String(refSpl ? Number((refSpl.longitude + 0.0014).toFixed(6)) : DHAKA_DEFAULT_CENTER.lng));
    setActiveTab('field-assets');
    setAssetFormMode('create');
  }

  function openEditAssetForm(asset: FieldAsset) {
    setFaFormError('');
    setFaGpsStatus('');
    setEditingAsset(asset);
    setFaKind(asset.kind);
    setFaCode(asset.code);
    setFaName(asset.name);
    setFaOltId(asset.oltId || '');
    setFaSplitterId(asset.splitterId || '');
    setFaCoreCount(String(asset.coreCount));
    setFaUsedCores(String(asset.usedCores));
    setFaPoleOwner(asset.poleOwner || 'DESCO');
    setFaAddress(asset.address);
    setFaStatus(asset.status);
    setFaNotes(asset.notes || '');
    setFaLat(String(asset.latitude));
    setFaLng(String(asset.longitude));
    setActiveTab('field-assets');
    setAssetFormMode('edit');
  }

  function handleDetectAssetGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFaGpsStatus('Browser GPS geolocation is unavailable.');
      return;
    }
    setFaGpsLoading(true);
    setFaGpsStatus('Acquiring GPS fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFaLat(pos.coords.latitude.toFixed(6));
        setFaLng(pos.coords.longitude.toFixed(6));
        setFaGpsStatus(`GPS captured (±${Math.round(pos.coords.accuracy)}m)`);
        setFaGpsLoading(false);
      },
      () => {
        setFaGpsStatus('Unable to lock GPS. Click anywhere on the map to set Lat/Long.');
        setFaGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }

  async function handleSaveFieldAsset(e: React.FormEvent) {
    e.preventDefault();
    setFaFormError('');
    if (!isValidLatLng(faLatNum, faLngNum)) {
      setFaFormError('Enter valid GPS Latitude (-90..90) and Longitude (-180..180) or click the map.');
      return;
    }
    const coreCount = Math.max(1, Math.min(288, Number(faCoreCount) || 24));
    const usedCores = Math.max(0, Math.min(coreCount, Number(faUsedCores) || 0));

    const payload: Omit<FieldAsset, 'id' | 'updatedAt'> = {
      code: faCode.trim().toUpperCase(),
      name: faName.trim(),
      kind: faKind,
      oltId: faOltId || undefined,
      splitterId: faSplitterId || undefined,
      coreCount,
      usedCores,
      poleOwner: faPoleOwner.trim() || undefined,
      address: faAddress.trim(),
      latitude: Number(faLatNum.toFixed(6)),
      longitude: Number(faLngNum.toFixed(6)),
      status: faStatus,
      notes: faNotes.trim() || undefined,
    };

    setFaSaving(true);
    try {
      if (assetFormMode === 'edit' && editingAsset) {
        if (onUpdateFieldAsset) {
          await onUpdateFieldAsset(editingAsset.id, payload);
        } else if (token) {
          await ispApi.updateFieldAsset(token, editingAsset.id, payload);
          onNotify(`Updated ${payload.kind} ${payload.code} GPS (${payload.latitude}, ${payload.longitude}).`);
          onRefresh();
        } else {
          onNotify('Sign in as System, Admin, or Engineer to save TJ Box / Pole edits.');
          onOpenAuth?.();
          return;
        }
      } else {
        if (onCreateFieldAsset) {
          await onCreateFieldAsset(payload);
        } else if (token) {
          await ispApi.createFieldAsset(token, payload);
          onNotify(`Registered ${payload.kind} ${payload.code} at ${payload.address}.`);
          onRefresh();
        } else {
          onNotify('Sign in as System, Admin, or Engineer to register a new TJ Box / Pole.');
          onOpenAuth?.();
          return;
        }
      }
      setAssetFormMode('closed');
      setEditingAsset(null);
    } catch (err) {
      setFaFormError(err instanceof Error ? err.message : 'Failed to save TJ Box / Pole');
    } finally {
      setFaSaving(false);
    }
  }

  // Summary KPIs across all splitters
  const fleetStats = useMemo(() => {
    let totalPorts = 0;
    let usedPorts = 0;
    let fullCount = 0;
    splitters.forEach((sp) => {
      const st = getSplitterPortStats(sp, subscribers);
      totalPorts += st.total;
      usedPorts += st.used;
      if (st.isFull) fullCount += 1;
    });
    return {
      totalBoxes: splitters.length,
      totalPorts,
      usedPorts,
      freePorts: Math.max(0, totalPorts - usedPorts),
      fullCount,
    };
  }, [splitters, subscribers]);

  const heading =
    mode === 'sq-location'
      ? 'SQ Location Pin Finder — Field GPS & Pole Lookup'
      : mode === 'engineer'
        ? 'Optical Splitter Boxes, GPS Coordinates & Port Allocation'
        : 'Distribution Box & Splitter Tray Inventory (GPS Mapped)';

  const subheading =
    'Manage 1:8 / 1:16 / 1:32 splitter boxes with exact GPS Lat/Long, pole notes, physical port limits, and live subscriber drops';

  // Total cable distance on current splitter
  const currentTotalDropMeters = connectedSubs.reduce((sum, s) => sum + s.splitterToOnuMeters, 0);
  const currentTrunkMeters = currentSplitter ? Math.round(currentSplitter.trunkDistanceKm * 1000) : 0;
  const currentOltStraightMeters = useMemo(() => {
    if (!currentSplitter || !currentOlt) return null;
    if (!isValidLatLng(currentSplitter.latitude, currentSplitter.longitude)) return null;
    const oltCoords = getOltCoords(currentOlt, 0);
    return haversineMeters(
      oltCoords.lat,
      oltCoords.lng,
      currentSplitter.latitude,
      currentSplitter.longitude
    );
  }, [currentSplitter, currentOlt]);

  return (
    <div className="space-y-5">
      {/* Compact Fleet Occupancy Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">GPS Splitter Boxes</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
            {fleetStats.totalBoxes}
          </div>
          <div className="mt-0.5 text-[11px] text-cyan-400">Across {olts.length} OLT POPs</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Physical Ports Used</div>
          <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
            {fleetStats.usedPorts} / {fleetStats.totalPorts}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Hard port limit enforced</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Available Free Ports</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {fleetStats.freePorts}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Ready for new drops</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Saturated (Full) Boxes</div>
          <div
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              fleetStats.fullCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {fleetStats.fullCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {fleetStats.fullCount > 0 ? 'Needs split upgrade' : 'Capacity healthy'}
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="noc-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              {mode === 'box' ? (
                <Box className="h-4 w-4 text-cyan-400" />
              ) : (
                <MapPin className="h-4 w-4 text-cyan-400" />
              )}
              <span>{heading}</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">{subheading}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Switch between Splitter Boxes (SQ) and TJ Boxes / Poles */}
            <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#090d16] p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('splitters')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'splitters'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Splitter Boxes ({splitters.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('field-assets')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'field-assets'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                TJ Boxes &amp; Poles ({fieldAssets.length})
              </button>
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'splitters'
                  ? 'Filter box code, pole, address...'
                  : 'Filter TJ code, pole, owner...'
              }
              className="w-48 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
            {canManage && activeTab === 'splitters' && (
              <button
                type="button"
                onClick={() => (formMode === 'create' ? setFormMode('closed') : openCreateForm())}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Splitter Box</span>
              </button>
            )}
            {canManage && activeTab === 'field-assets' && (
              <button
                type="button"
                onClick={() =>
                  assetFormMode === 'create' ? setAssetFormMode('closed') : openCreateAssetForm('TJ Box')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add TJ Box / Pole</span>
              </button>
            )}
          </div>
        </div>

        {/* TJ BOXES (SPLICE CLOSURES) & POLES TAB */}
        {activeTab === 'field-assets' && (
          <div className="mt-5 space-y-5">
            {assetFormMode !== 'closed' && canManage && (
              <form
                onSubmit={handleSaveFieldAsset}
                className="rounded-xl border border-indigo-500/40 bg-[#090f1d] p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-indigo-200">
                      {assetFormMode === 'edit' && editingAsset
                        ? `Edit ${editingAsset.kind}: ${editingAsset.code}`
                        : 'Add TJ Box (Splice Closure) or Utility Pole — Click Map to Pick GPS'}
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Click anywhere on the Dark NOC, Street, or Satellite Hybrid map to auto-fill exact Latitude &amp; Longitude
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAssetFormMode('closed');
                      setEditingAsset(null);
                      setFaFormError('');
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {faFormError && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{faFormError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Asset Type *
                      </label>
                      <select
                        value={faKind}
                        onChange={(e) => {
                          const k = e.target.value as FieldAssetKind;
                          setFaKind(k);
                          if (assetFormMode === 'create') {
                            setFaCode(
                              k === 'TJ Box'
                                ? `TJ-DHK-${String(fieldAssets.length + 1).padStart(2, '0')}`
                                : `POLE-DESCO-${410 + fieldAssets.length}`
                            );
                          }
                        }}
                        className={`${inputCls} mt-1`}
                      >
                        <option value="TJ Box">TJ Box (Splice Closure)</option>
                        <option value="Pole">Utility Pole (Overhead Fiber)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Asset Code / Tag *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={faKind === 'TJ Box' ? 'TJ-M10-04' : 'POLE-DESCO-512'}
                        value={faCode}
                        onChange={(e) => setFaCode(e.target.value.toUpperCase())}
                        className={`${inputCls} mt-1 font-mono`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Asset Name / Landmark Label *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Mirpur-11 Kalshi Crossing 24C Dome Closure"
                        value={faName}
                        onChange={(e) => setFaName(e.target.value)}
                        className={`${inputCls} mt-1`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Fiber Core Capacity
                      </label>
                      <select
                        value={faCoreCount}
                        onChange={(e) => setFaCoreCount(e.target.value)}
                        className={`${inputCls} mt-1 font-mono`}
                      >
                        <option value="4">4 Core</option>
                        <option value="8">8 Core</option>
                        <option value="12">12 Core</option>
                        <option value="24">24 Core</option>
                        <option value="48">48 Core</option>
                        <option value="96">96 Core</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Spliced / Used Cores
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={288}
                        value={faUsedCores}
                        onChange={(e) => setFaUsedCores(e.target.value)}
                        className={`${inputCls} mt-1 font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Linked Splitter Box (SQ)
                      </label>
                      <select
                        value={faSplitterId}
                        onChange={(e) => setFaSplitterId(e.target.value)}
                        className={`${inputCls} mt-1`}
                      >
                        <option value="">None (Trunk Only)</option>
                        {splitters.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.code} — {sp.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Pole Authority / Owner
                      </label>
                      <input
                        type="text"
                        placeholder="DESCO / DPDC / Own Steel Pole"
                        value={faPoleOwner}
                        onChange={(e) => setFaPoleOwner(e.target.value)}
                        className={`${inputCls} mt-1`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Physical Condition
                      </label>
                      <select
                        value={faStatus}
                        onChange={(e) => setFaStatus(e.target.value as FieldAsset['status'])}
                        className={`${inputCls} mt-1`}
                      >
                        <option value="Healthy">Healthy</option>
                        <option value="Needs Splice Check">Needs Splice Check</option>
                        <option value="Damaged">Damaged</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Parent OLT
                      </label>
                      <select
                        value={faOltId}
                        onChange={(e) => setFaOltId(e.target.value)}
                        className={`${inputCls} mt-1`}
                      >
                        <option value="">None</option>
                        {olts.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.vendor})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Street / Pole Address *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Road, Block, Sector, Nearby Metro Pillar"
                        value={faAddress}
                        onChange={(e) => setFaAddress(e.target.value)}
                        className={`${inputCls} mt-1`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        GPS Latitude *
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={faLat}
                        onChange={(e) => setFaLat(e.target.value)}
                        className={`${inputCls} mt-1 font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300">
                        GPS Longitude *
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={faLng}
                        onChange={(e) => setFaLng(e.target.value)}
                        className={`${inputCls} mt-1 font-mono tabular-nums`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-300">
                        Splice Tray / Slack Loop Notes
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 30m slack coil, Tray #1 blue-orange core active"
                        value={faNotes}
                        onChange={(e) => setFaNotes(e.target.value)}
                        className={`${inputCls} mt-1`}
                      />
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDetectAssetGps}
                        disabled={faGpsLoading}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20 whitespace-nowrap"
                      >
                        {faGpsLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Crosshair className="h-3.5 w-3.5" />
                        )}
                        <span>Auto-Detect My GPS</span>
                      </button>
                      {faGpsStatus && (
                        <span className="font-mono text-[11px] text-indigo-300">{faGpsStatus}</span>
                      )}
                    </div>
                  </div>

                  {/* Interactive Click-to-Pick Leaflet Map */}
                  <div className="lg:col-span-6 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-300">
                        Click Anywhere on Map to Pick Exact {faKind} Lat/Long
                      </span>
                      <span className="font-mono text-indigo-300 tabular-nums">
                        {isValidLatLng(faLatNum, faLngNum)
                          ? `${faLatNum.toFixed(5)}, ${faLngNum.toFixed(5)}`
                          : 'Select point'}
                      </span>
                    </div>
                    <MiniGpsMapPicker
                      latitude={faLatNum}
                      longitude={faLngNum}
                      onChange={(lat, lng) => {
                        setFaLat(lat.toFixed(6));
                        setFaLng(lng.toFixed(6));
                      }}
                      pinLabel={faCode || faKind}
                      pinColor={faKind === 'TJ Box' ? '#818cf8' : '#fbbf24'}
                      heightClass="h-80"
                      referenceMarkers={assetMapRefMarkers}
                      connectToRefId={faSplitterId ? `spl:${faSplitterId}` : null}
                    />
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAssetFormMode('closed');
                          setEditingAsset(null);
                        }}
                        className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={faSaving}
                        className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        {faSaving
                          ? 'Saving...'
                          : assetFormMode === 'edit'
                            ? `Update ${faKind}`
                            : `Save ${faKind}`}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* TJ Boxes & Poles Directory Grid */}
            {filteredFieldAssets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-[#090f1d] p-8 text-center text-xs text-slate-400">
                No TJ Boxes or Utility Poles match your filter. Click &ldquo;Add TJ Box / Pole&rdquo; to pin one on the map.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredFieldAssets.map((fa) => {
                  const pct = Math.min(100, Math.round((fa.usedCores / Math.max(1, fa.coreCount)) * 100));
                  const linkedSpl = splitters.find((s) => s.id === fa.splitterId);
                  const isTj = fa.kind === 'TJ Box';
                  return (
                    <div
                      key={fa.id}
                      className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-2.5 hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Waypoints
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isTj ? 'text-indigo-400' : 'text-amber-400'
                              }`}
                            />
                            <span className="font-mono text-xs font-bold text-slate-100 truncate">
                              {fa.code}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                isTj
                                  ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {fa.kind}
                            </span>
                          </div>
                          <div className="mt-1 text-xs font-semibold text-slate-200 truncate">
                            {fa.name}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            fa.status === 'Healthy'
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                              : fa.status === 'Needs Splice Check'
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {fa.status}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400 truncate">{fa.address}</div>

                      <div>
                        <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                          <span>
                            Cores: {fa.usedCores}/{fa.coreCount}C ({pct}%)
                          </span>
                          <span>{fa.poleOwner || 'Overhead'}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full ${
                              pct >= 85 ? 'bg-amber-400' : isTj ? 'bg-indigo-400' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
                        <span>
                          GPS {fa.latitude.toFixed(5)}, {fa.longitude.toFixed(5)}
                        </span>
                        {linkedSpl && <span className="text-cyan-300">Feeds {linkedSpl.code}</span>}
                      </div>

                      {fa.notes && (
                        <div className="text-[11px] text-slate-500 line-clamp-2">{fa.notes}</div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-800/80 pt-2.5">
                        {isTj && onOpenTjSplice && (
                          <button
                            type="button"
                            onClick={() => onOpenTjSplice(fa)}
                            className="inline-flex items-center gap-1 rounded-md border border-indigo-500/45 bg-indigo-500/15 px-2 py-1 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-500/25 whitespace-nowrap"
                          >
                            <Cable className="h-3 w-3 text-indigo-300" />
                            <span>Splice Diagram ({fa.splices?.length || 0})</span>
                          </button>
                        )}
                        {onLocateAssetOnMap && (
                          <button
                            type="button"
                            onClick={() => onLocateAssetOnMap(fa.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <Navigation className="h-3 w-3" />
                            <span>View on GIS Map</span>
                          </button>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEditAssetForm(fa)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-cyan-500/50"
                          >
                            <Edit3 className="h-3 w-3 text-cyan-400" />
                            <span>Edit GPS</span>
                          </button>
                        )}
                        {canDelete && (onDeleteFieldAsset || token) && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (onDeleteFieldAsset) {
                                await onDeleteFieldAsset(fa.id);
                              } else if (token) {
                                await ispApi.deleteFieldAsset(token, fa.id);
                                onNotify(`Removed ${fa.kind} ${fa.code}.`);
                                onRefresh();
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Add / Edit Splitter Box GPS Form */}
        {activeTab === 'splitters' && formMode !== 'closed' && canManage && (
          <form
            onSubmit={handleSaveSplitter}
            className="mt-5 rounded-xl border border-cyan-500/35 bg-[#090f1d] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-display text-sm font-bold text-cyan-200">
                  {formMode === 'edit' && editingSplitter
                    ? `Edit Splitter Box: ${editingSplitter.code}`
                    : 'Register New GPS Splitter Box / Distribution Closure'}
                </h4>
                <p className="text-[11px] text-slate-400">
                  Set Parent OLT, split ratio (1:8 / 1:16 / 1:32), pole notes, and drop the exact GPS pin on the map
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormMode('closed');
                  setEditingSplitter(null);
                  setFormError('');
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Splitter Code / ID *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SPL-M10-C"
                    value={spCode}
                    onChange={(e) => setSpCode(e.target.value.toUpperCase())}
                    className={`${inputCls} mt-1 font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Splitter Box Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mirpur-10 Road-7 Closure"
                    value={spName}
                    onChange={(e) => setSpName(e.target.value)}
                    className={`${inputCls} mt-1`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Parent OLT Station *
                  </label>
                  <select
                    value={spOltId}
                    onChange={(e) => setSpOltId(e.target.value)}
                    className={`${inputCls} mt-1`}
                  >
                    {olts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.vendor} · {o.ponType})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    OLT PON Port *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. GPON 0/1"
                    value={spPonPort}
                    onChange={(e) => setSpPonPort(e.target.value)}
                    className={`${inputCls} mt-1 font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Split Ratio (Physical Limit) *
                  </label>
                  <select
                    value={spRatio}
                    onChange={(e) => setSpRatio(e.target.value as '1:8' | '1:16' | '1:32')}
                    className={`${inputCls} mt-1 font-mono`}
                  >
                    <option value="1:8">1:8 PLC Splitter (Max 8 Ports)</option>
                    <option value="1:16">1:16 PLC Splitter (Max 16 Ports)</option>
                    <option value="1:32">1:32 PLC Splitter (Max 32 Ports)</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold text-slate-300">
                      OLT Trunk Fiber (km)
                    </label>
                    {formOltStraightMeters !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          setSpTrunkKm(
                            Math.max(0.05, Number(((formOltStraightMeters * 1.15) / 1000).toFixed(2))).toString()
                          )
                        }
                        className="font-mono text-[10px] text-cyan-400 hover:underline"
                        title="Estimate trunk cable km from straight-line GPS distance (+15% pole slack)"
                      >
                        Sync GPS ({formatDistanceMeters(formOltStraightMeters)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.05"
                    required
                    value={spTrunkKm}
                    onChange={(e) => setSpTrunkKm(e.target.value)}
                    className={`${inputCls} mt-1 font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Pole Number / Closure Tag
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. DESCO-P402"
                    value={spPole}
                    onChange={(e) => setSpPole(e.target.value)}
                    className={`${inputCls} mt-1 font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Field Note / Splice Tray Memo
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2nd floor pole bracket, tray #1"
                    value={spNotes}
                    onChange={(e) => setSpNotes(e.target.value)}
                    className={`${inputCls} mt-1`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Street / Pole Location Address *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Road, Block, Sector, Landmark"
                    value={spAddress}
                    onChange={(e) => setSpAddress(e.target.value)}
                    className={`${inputCls} mt-1`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    GPS Latitude *
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={spLat}
                    onChange={(e) => setSpLat(e.target.value)}
                    className={`${inputCls} mt-1 font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    GPS Longitude *
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={spLng}
                    onChange={(e) => setSpLng(e.target.value)}
                    className={`${inputCls} mt-1 font-mono tabular-nums`}
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={gpsLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
                  >
                    {gpsLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Crosshair className="h-3.5 w-3.5" />
                    )}
                    <span>Auto-Detect Pole GPS</span>
                  </button>
                  {gpsStatus && <span className="font-mono text-[11px] text-cyan-300">{gpsStatus}</span>}
                </div>
              </div>

              {/* Right Interactive GPS Pin Picker */}
              <div className="lg:col-span-6 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-300">
                    Splitter GPS Pin Selector (Click or Drag Pin)
                  </span>
                  {formOltStraightMeters !== null && (
                    <span className="font-mono text-emerald-400 tabular-nums">
                      Straight-line to OLT: {formatDistanceMeters(formOltStraightMeters)}
                    </span>
                  )}
                </div>
                <MiniGpsMapPicker
                  latitude={formLatNum}
                  longitude={formLngNum}
                  onChange={(lat, lng) => {
                    setSpLat(lat.toFixed(6));
                    setSpLng(lng.toFixed(6));
                  }}
                  pinLabel={spCode || 'Splitter Box'}
                  pinColor="#10b981"
                  heightClass="h-72"
                  referenceMarkers={mapRefMarkers}
                  connectToRefId={spOltId ? `olt:${spOltId}` : null}
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormMode('closed');
                      setEditingSplitter(null);
                    }}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
                  >
                    {saving
                      ? 'Saving...'
                      : formMode === 'edit'
                        ? 'Update Splitter Box'
                        : 'Save Splitter Box'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Splitter List & Port Matrix Inspector */}
        {activeTab === 'splitters' && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Splitter Cards with Visual Port Occupancy Badges */}
          <div className="space-y-2.5 lg:col-span-5">
            {filteredSplitters.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-[#090f1d] p-8 text-center text-xs text-slate-400">
                No splitter boxes match your filter.
              </div>
            ) : (
              filteredSplitters.map((sp) => {
                const stats = getSplitterPortStats(sp, subscribers);
                const pct = Math.min(100, Math.round((stats.used / Math.max(1, stats.total)) * 100));
                const isSelected = currentSplitter?.id === sp.id;
                const nearFull = !stats.isFull && pct >= 75;
                const barColor = stats.isFull
                  ? 'bg-rose-500'
                  : nearFull
                    ? 'bg-amber-400'
                    : 'bg-emerald-400';
                const statusBadgeCls = stats.isFull
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : nearFull
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300';

                return (
                  <div
                    key={sp.id}
                    onClick={() => setSelectedId(sp.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(sp.id);
                      }
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#090f1d] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-bold text-cyan-300 truncate">
                          {sp.code}
                        </span>
                        <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                          {sp.ratio}
                        </span>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums whitespace-nowrap ${statusBadgeCls}`}
                      >
                        {stats.isFull
                          ? `FULL (${stats.used}/${stats.total})`
                          : `${stats.used}/${stats.total} Used · ${stats.free} Free`}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-100 truncate">{sp.name}</div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditForm(sp);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 hover:border-cyan-500/50"
                        >
                          <Edit3 className="h-2.5 w-2.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-1 text-[11px] text-slate-400 truncate">{sp.locationAddress}</div>

                    {/* Visual Port Occupancy Meter */}
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
                      <span>
                        Pole {sp.poleNumber} · {sp.ponPort}
                      </span>
                      <span>
                        GPS {sp.latitude.toFixed(4)}, {sp.longitude.toFixed(4)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Column: Selected Splitter Inspector + Visual Port Matrix + Subscribers */}
          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-5 lg:col-span-7 space-y-5">
            {currentSplitter && currentStats ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        {currentSplitter.code}
                      </span>
                      <span className="font-mono text-xs text-slate-400">
                        {currentOlt ? `${currentOlt.name} · ` : ''}
                        {currentSplitter.ponPort} ({currentSplitter.ratio})
                      </span>
                    </div>
                    <h4 className="mt-1 text-base font-bold text-slate-100">
                      {currentSplitter.name}
                    </h4>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {currentSplitter.locationAddress} · Pole{' '}
                      <span className="font-mono text-slate-300">{currentSplitter.poleNumber}</span>
                    </div>
                    {currentSplitter.notes && (
                      <div className="mt-1 text-[11px] text-slate-500">
                        Note: {currentSplitter.notes}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openEditForm(currentSplitter)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Edit Box / GPS</span>
                      </button>
                    )}
                    {onLocateOnMap && (
                      <button
                        type="button"
                        onClick={() => onLocateOnMap(currentSplitter.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>View on GIS Map</span>
                      </button>
                    )}
                    <a
                      href={`https://maps.google.com/?q=${currentSplitter.latitude},${currentSplitter.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Google Maps</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Telemetry Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                    <div className="text-[11px] text-slate-400">OLT Trunk (OTDR)</div>
                    <div className="mt-1 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                      {formatDistanceMeters(currentTrunkMeters)}
                    </div>
                    {currentOltStraightMeters !== null && (
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                        GPS: {formatDistanceMeters(currentOltStraightMeters)}
                      </div>
                    )}
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                    <div className="text-[11px] text-slate-400">Total Drop Cable</div>
                    <div className="mt-1 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      {formatDistanceMeters(currentTotalDropMeters)}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                      Sum of {connectedSubs.length} drops
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                    <div className="text-[11px] text-slate-400">GPS Coordinates</div>
                    <div className="mt-1 font-mono text-xs font-bold text-slate-100 tabular-nums">
                      {currentSplitter.latitude.toFixed(5)}
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-100 tabular-nums">
                      {currentSplitter.longitude.toFixed(5)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                    <div className="text-[11px] text-slate-400">Port Occupancy</div>
                    <div
                      className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                        currentStats.isFull ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {currentStats.used} / {currentStats.total}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {currentStats.isFull
                        ? 'Capacity reached'
                        : `${currentStats.free} port(s) free`}
                    </div>
                  </div>
                </div>

                {/* Visual Port Matrix (Port 1..N) */}
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-200">
                      Physical Splitter Port Matrix ({currentSplitter.ratio})
                    </div>
                    {onOpenNewSubscriber && !currentStats.isFull && canManage && (
                      <button
                        type="button"
                        onClick={onOpenNewSubscriber}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline"
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>Provision Customer on Free Port</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {Array.from({ length: currentStats.total }, (_, idx) => idx + 1).map((port) => {
                      const sub = currentStats.occupiedPorts.get(port);
                      const healthColor =
                        sub?.opticalHealth === 'LOS / Critical'
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                          : sub?.opticalHealth === 'Weak Signal'
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                            : sub
                              ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
                              : 'border-emerald-500/25 bg-[#0d1526] text-emerald-400/90';

                      return (
                        <button
                          key={port}
                          type="button"
                          onClick={() => {
                            if (sub && onEditSubscriber) onEditSubscriber(sub);
                          }}
                          disabled={!sub || !onEditSubscriber}
                          title={
                            sub
                              ? `Port #${port}: ${sub.userId} — ${sub.fullName} (${sub.onuRxDbm.toFixed(2)} dBm)`
                              : `Port #${port}: Available`
                          }
                          className={`rounded-lg border px-2 py-2 text-left transition-colors ${healthColor} ${
                            sub && onEditSubscriber ? 'cursor-pointer hover:brightness-125' : 'cursor-default'
                          }`}
                        >
                          <div className="font-mono text-[10px] font-bold tabular-nums">P{port}</div>
                          <div className="mt-0.5 truncate font-mono text-[10px]">
                            {sub ? sub.userId : 'FREE'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Connected Subscribers Table */}
                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-300">
                    Connected Customer Drops ({connectedSubs.length})
                  </div>
                  {connectedSubs.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-700 bg-[#0d1526] p-6 text-center text-xs text-slate-400">
                      No subscribers assigned to this splitter box yet. All {currentStats.total} ports are free.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0d1526]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400">
                            <th className="px-3 py-2 font-medium">Port</th>
                            <th className="px-3 py-2 font-medium">User / Premises</th>
                            <th className="px-3 py-2 font-medium">Home GPS</th>
                            <th className="px-3 py-2 font-medium text-right">GPS / OTDR Drop</th>
                            <th className="px-3 py-2 font-medium text-right">Rx Power</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                          {connectedSubs.map((sub) => {
                            const homeCoords = getSubscriberCoords(sub, currentSplitter);
                            const gpsDropMeters =
                              isValidLatLng(currentSplitter.latitude, currentSplitter.longitude)
                                ? haversineMeters(
                                    currentSplitter.latitude,
                                    currentSplitter.longitude,
                                    homeCoords.lat,
                                    homeCoords.lng
                                  )
                                : null;

                            return (
                              <tr
                                key={sub.id}
                                onClick={() => onEditSubscriber?.(sub)}
                                className={onEditSubscriber ? 'cursor-pointer hover:bg-slate-800/40' : ''}
                              >
                                <td className="px-3 py-2 font-bold text-slate-200">
                                  #{sub.splitterPort}
                                </td>
                                <td className="px-3 py-2 font-sans">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-bold text-cyan-300">
                                      {sub.userId}
                                    </span>
                                    <span className="text-slate-100">{sub.fullName}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                    {sub.address}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-[11px] text-slate-300">
                                  {homeCoords.lat.toFixed(5)}, {homeCoords.lng.toFixed(5)}
                                  {homeCoords.isEstimated && (
                                    <span className="ml-1 text-[10px] text-amber-400">(est)</span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <div className="text-cyan-300 font-semibold">
                                    OTDR {sub.splitterToOnuMeters}m
                                  </div>
                                  {gpsDropMeters !== null && (
                                    <div className="text-[10px] text-slate-400">
                                      GPS {formatDistanceMeters(gpsDropMeters)}
                                    </div>
                                  )}
                                </td>
                                <td
                                  className={`px-3 py-2 text-right font-semibold ${
                                    sub.opticalHealth === 'Optimal'
                                      ? 'text-emerald-400'
                                      : sub.opticalHealth === 'Weak Signal'
                                        ? 'text-amber-400'
                                        : 'text-rose-400'
                                  }`}
                                >
                                  {sub.onuRxDbm.toFixed(2)} dBm
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Select a splitter box on the left or register a new one to inspect GPS coordinates and port allocation.
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
