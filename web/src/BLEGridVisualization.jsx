import React, { useState, useEffect, useRef } from 'react';
import { Radio, Navigation, Target, Activity, Grid3x3, Users, Link2, Clock, AlertCircle } from 'lucide-react';
import io from 'socket.io-client';

const BLEGridVisualization = () => {
    const [devices, setDevices] = useState({});
    const [selectedDevice, setSelectedDevice] = useState(null);
    const [gridData, setGridData] = useState(null);
    const [timestamp, setTimestamp] = useState('--:--:--');
    const [connected, setConnected] = useState(false);
    const [deviceHistory, setDeviceHistory] = useState({});
    const [showHeatmap, setShowHeatmap] = useState(false);
    const [activeTab, setActiveTab] = useState('map');
    const [contactHistory, setContactHistory] = useState([]);
    const [activeContacts, setActiveContacts] = useState([]);
    const socketRef = useRef(null);

    // Room and grid configuration
    const ROOM_WIDTH = 5.93;
    const ROOM_LENGTH = 5.96;
    const CANVAS_SIZE = 600;

    const anchors = {
        'ANCHOR-1': { x: 0.0, y: 0.0, label: 'A1' },
        'ANCHOR-2': { x: ROOM_WIDTH, y: 0.0, label: 'A2' },
        'ANCHOR-3': { x: ROOM_WIDTH / 2, y: ROOM_LENGTH, label: 'A3' }
    };

    // Device color palette
    const deviceColors = [
        { primary: '#22d3ee', secondary: 'rgba(34, 211, 238, 0.4)', name: 'Cyan' },
        { primary: '#a78bfa', secondary: 'rgba(167, 139, 250, 0.4)', name: 'Purple' },
        { primary: '#34d399', secondary: 'rgba(52, 211, 153, 0.4)', name: 'Green' },
        { primary: '#fb923c', secondary: 'rgba(251, 146, 60, 0.4)', name: 'Orange' },
        { primary: '#f472b6', secondary: 'rgba(244, 114, 182, 0.4)', name: 'Pink' },
        { primary: '#fbbf24', secondary: 'rgba(251, 191, 36, 0.4)', name: 'Yellow' },
        { primary: '#60a5fa', secondary: 'rgba(96, 165, 250, 0.4)', name: 'Blue' },
        { primary: '#f87171', secondary: 'rgba(248, 113, 113, 0.4)', name: 'Red' },
    ];

    const getDeviceColor = (deviceId) => {
        const hash = deviceId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        return deviceColors[hash % deviceColors.length];
    };

    const toPixels = (x, y) => ({
        x: (x / ROOM_WIDTH) * CANVAS_SIZE,
        y: CANVAS_SIZE - (y / ROOM_LENGTH) * CANVAS_SIZE
    });

    const getHeatmapColor = (probability) => {
        if (probability === 0) return 'transparent';
        const normalizedProb = Math.min(probability * 50, 1);

        if (normalizedProb < 0.25) {
            const t = normalizedProb / 0.25;
            return `rgba(59, 130, 246, ${0.3 + t * 0.3})`;
        } else if (normalizedProb < 0.5) {
            const t = (normalizedProb - 0.25) / 0.25;
            return `rgba(34, 211, 238, ${0.4 + t * 0.3})`;
        } else if (normalizedProb < 0.75) {
            const t = (normalizedProb - 0.5) / 0.25;
            return `rgba(34, 197, 94, ${0.5 + t * 0.3})`;
        } else {
            const t = (normalizedProb - 0.75) / 0.25;
            return `rgba(251, 191, 36, ${0.6 + t * 0.4})`;
        }
    };

    // Check if two devices are in contact
    const areDevicesInContact = (device1Id, device2Id) => {
        return activeContacts.some(contact =>
            (contact.device1_id === device1Id && contact.device2_id === device2Id) ||
            (contact.device1_id === device2Id && contact.device2_id === device1Id)
        );
    };

    useEffect(() => {
        socketRef.current = io('http://localhost:5000', {
            transports: ['websocket', 'polling']
        });

        socketRef.current.on('connect', () => {
            console.log('✅ Connected to server');
            setConnected(true);
        });

        socketRef.current.on('disconnect', () => {
            console.log('❌ Disconnected from server');
            setConnected(false);
        });

        socketRef.current.on('all_devices', (data) => {
            if (data.devices && Array.isArray(data.devices)) {
                const devicesMap = {};
                data.devices.forEach(device => {
                    devicesMap[device.device_id] = {
                        id: device.device_id,
                        name: device.device_name,
                        x: device.position.x,
                        y: device.position.y,
                        bestCell: device.best_cell,
                        confidence: device.confidence,
                        timestamp: device.timestamp,
                        distances: device.distances || {}
                    };

                    setDeviceHistory(prev => {
                        const deviceHist = prev[device.device_id] || [];
                        const newHist = [...deviceHist, { x: device.position.x, y: device.position.y }].slice(-30);
                        return { ...prev, [device.device_id]: newHist };
                    });
                });

                setDevices(devicesMap);
                setTimestamp(data.timestamp);
            }
        });

        // Listen for contact events
        socketRef.current.on('contact_event', (data) => {
            console.log('🤝 Contact event:', data);
            if (data.type === 'new') {
                // New contact detected - could show notification
                data.contacts.forEach(contact => {
                    console.log(`New contact: ${contact.device1_name} ↔ ${contact.device2_name}`);
                });
            } else if (data.type === 'ended') {
                // Contact ended - add to history
                setContactHistory(prev => [...data.contacts, ...prev].slice(0, 100));
            }
        });

        // Listen for active contacts
        socketRef.current.on('active_contacts', (data) => {
            setActiveContacts(data.contacts || []);
        });

        // Fetch initial data
        fetch('http://localhost:5000/devices/positions')
            .then(res => res.json())
            .then(data => {
                if (data.devices && Array.isArray(data.devices)) {
                    const devicesMap = {};
                    data.devices.forEach(device => {
                        devicesMap[device.device_id] = {
                            id: device.device_id,
                            name: device.device_name,
                            x: device.position.x,
                            y: device.position.y,
                            bestCell: device.best_cell,
                            confidence: device.confidence,
                            timestamp: device.timestamp,
                            distances: device.distances || {}
                        };
                    });
                    setDevices(devicesMap);
                }
            })
            .catch(err => console.error('Failed to fetch initial positions:', err));

        // Fetch contact history
        fetch('http://localhost:5000/contacts/history')
            .then(res => res.json())
            .then(data => {
                setContactHistory(data.contacts || []);
            })
            .catch(err => console.error('Failed to fetch contact history:', err));

        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
            }
        };
    }, []);

    useEffect(() => {
        if (!showHeatmap) return;

        const fetchHeatmap = async () => {
            try {
                const response = await fetch('http://localhost:5000/grid/heatmap');
                if (response.ok) {
                    const data = await response.json();
                    setGridData(data);
                }
            } catch (error) {
                console.error('Failed to fetch heatmap:', error);
            }
        };

        const interval = setInterval(fetchHeatmap, 1000);
        fetchHeatmap();

        return () => clearInterval(interval);
    }, [showHeatmap]);

    const deviceList = Object.values(devices);
    const activeDevice = selectedDevice && devices[selectedDevice] ? devices[selectedDevice] : deviceList[0];

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-8">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Grid3x3 className="w-8 h-8 text-cyan-400" />
                            <h1 className="text-3xl font-bold text-white">BLE Grid Localization</h1>
                            <div className="flex items-center gap-2 ml-4 px-3 py-1 bg-slate-700/50 rounded-lg">
                                <Users className="w-4 h-4 text-cyan-400" />
                                <span className="text-sm text-slate-300">{deviceList.length} device{deviceList.length !== 1 ? 's' : ''}</span>
                            </div>
                            {activeContacts.length > 0 && (
                                <div className="flex items-center gap-2 px-3 py-1 bg-amber-600/20 border border-amber-600/50 rounded-lg">
                                    <AlertCircle className="w-4 h-4 text-amber-400" />
                                    <span className="text-sm text-amber-300">{activeContacts.length} active contact{activeContacts.length !== 1 ? 's' : ''}</span>
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-4">
                            {activeTab === 'map' && (
                                <button
                                    onClick={() => setShowHeatmap(!showHeatmap)}
                                    className={`px-4 py-2 rounded-lg transition-colors ${showHeatmap
                                            ? 'bg-cyan-600 text-white'
                                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                                        }`}
                                >
                                    {showHeatmap ? 'Hide' : 'Show'} Heatmap
                                </button>
                            )}
                            <div className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                                <span className="text-sm text-slate-300">
                                    {connected ? 'Connected' : 'Disconnected'}
                                </span>
                            </div>
                        </div>
                    </div>
                    <p className="text-slate-400 mt-2">Real-time multi-device indoor positioning for contact tracing</p>

                    {/* Tab Switcher */}
                    <div className="mt-4 flex gap-2">
                        <button
                            onClick={() => setActiveTab('map')}
                            className={`px-6 py-2 rounded-lg transition-all ${activeTab === 'map'
                                    ? 'bg-cyan-600 text-white shadow-lg'
                                    : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                <Navigation className="w-4 h-4" />
                                <span>Position Map</span>
                            </div>
                        </button>
                        <button
                            onClick={() => setActiveTab('contacts')}
                            className={`px-6 py-2 rounded-lg transition-all ${activeTab === 'contacts'
                                    ? 'bg-cyan-600 text-white shadow-lg'
                                    : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                <Link2 className="w-4 h-4" />
                                <span>Contact Tracing</span>
                                {contactHistory.length > 0 && (
                                    <span className="px-2 py-0.5 bg-white/20 rounded-full text-xs">
                                        {contactHistory.length}
                                    </span>
                                )}
                            </div>
                        </button>
                    </div>
                </div>

                {/* Map Tab */}
                {activeTab === 'map' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Main Grid Visualization */}
                        <div className="lg:col-span-2 bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                    <Navigation className="w-5 h-5 text-cyan-400" />
                                    Position Map
                                </h2>
                                <span className="text-sm text-slate-400 font-mono">{timestamp}</span>
                            </div>

                            <div className="relative bg-slate-900/80 rounded-xl" style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}>
                                {/* Grid lines */}
                                <svg className="absolute inset-0 opacity-20" width={CANVAS_SIZE} height={CANVAS_SIZE}>
                                    <defs>
                                        <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
                                            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgb(148, 163, 184)" strokeWidth="0.5" />
                                        </pattern>
                                    </defs>
                                    <rect width={CANVAS_SIZE} height={CANVAS_SIZE} fill="url(#grid)" />
                                </svg>

                                {/* Heatmap */}
                                {showHeatmap && gridData && gridData.heatmap && (
                                    <svg className="absolute inset-0 pointer-events-none">
                                        {gridData.heatmap.map((cell, idx) => {
                                            const cellSize = (gridData.grid_size / ROOM_WIDTH) * CANVAS_SIZE;
                                            const px = toPixels(cell.x, cell.y);
                                            const color = getHeatmapColor(cell.probability);

                                            return (
                                                <rect
                                                    key={idx}
                                                    x={px.x - cellSize / 2}
                                                    y={px.y - cellSize / 2}
                                                    width={cellSize}
                                                    height={cellSize}
                                                    fill={color}
                                                    opacity={0.8}
                                                />
                                            );
                                        })}
                                    </svg>
                                )}

                                {/* Room boundary */}
                                <div className="absolute inset-0 border-2 border-slate-600 rounded-xl" />

                                {/* Contact lines between devices */}
                                {activeContacts.map((contact, idx) => {
                                    const dev1 = devices[contact.device1_id];
                                    const dev2 = devices[contact.device2_id];
                                    if (!dev1 || !dev2) return null;

                                    const px1 = toPixels(dev1.x, dev1.y);
                                    const px2 = toPixels(dev2.x, dev2.y);

                                    return (
                                        <svg key={`contact-${idx}`} className="absolute inset-0 pointer-events-none z-15">
                                            <line
                                                x1={px1.x}
                                                y1={px1.y}
                                                x2={px2.x}
                                                y2={px2.y}
                                                stroke="#f59e0b"
                                                strokeWidth="3"
                                                strokeDasharray="5 5"
                                                opacity="0.6"
                                            />
                                        </svg>
                                    );
                                })}

                                {/* History trails */}
                                {Object.entries(deviceHistory).map(([deviceId, history]) => {
                                    if (history.length < 2) return null;
                                    const color = getDeviceColor(deviceId);
                                    const isSelected = selectedDevice === deviceId;

                                    return (
                                        <svg key={`trail-${deviceId}`} className="absolute inset-0 pointer-events-none">
                                            <path
                                                d={history.map((pt, i) => {
                                                    const px = toPixels(pt.x, pt.y);
                                                    return `${i === 0 ? 'M' : 'L'} ${px.x} ${px.y}`;
                                                }).join(' ')}
                                                stroke={color.secondary}
                                                strokeWidth={isSelected ? "4" : "2"}
                                                fill="none"
                                                strokeLinecap="round"
                                                opacity={isSelected ? 0.6 : 0.3}
                                            />
                                        </svg>
                                    );
                                })}

                                {/* Anchors */}
                                {Object.entries(anchors).map(([id, anchor]) => {
                                    const px = toPixels(anchor.x, anchor.y);
                                    return (
                                        <div
                                            key={id}
                                            className="absolute transform -translate-x-1/2 -translate-y-1/2 z-10"
                                            style={{ left: px.x, top: px.y }}
                                        >
                                            <div className="relative">
                                                <div className="w-6 h-6 bg-amber-500 rounded-full shadow-lg shadow-amber-500/50 border-2 border-amber-300 animate-pulse" />
                                                <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                                                    <span className="text-xs font-mono text-amber-400 font-semibold">{anchor.label}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Device markers */}
                                {deviceList.map((device) => {
                                    const px = toPixels(device.x, device.y);
                                    const color = getDeviceColor(device.id);
                                    const isSelected = selectedDevice === device.id;
                                    const inContact = activeContacts.some(c =>
                                        c.device1_id === device.id || c.device2_id === device.id
                                    );

                                    return (
                                        <div
                                            key={device.id}
                                            className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out z-20 cursor-pointer"
                                            style={{ left: px.x, top: px.y }}
                                            onClick={() => setSelectedDevice(device.id)}
                                        >
                                            <div className="relative">
                                                {inContact && (
                                                    <div className="absolute -inset-2 bg-amber-500/30 rounded-full animate-pulse" />
                                                )}
                                                <div
                                                    className={`rounded-full shadow-lg border-2 ${isSelected ? 'w-10 h-10' : 'w-8 h-8'}`}
                                                    style={{
                                                        backgroundColor: color.primary,
                                                        boxShadow: `0 0 20px ${color.secondary}`,
                                                        borderColor: inContact ? '#f59e0b' : (isSelected ? '#fff' : color.primary),
                                                        borderWidth: inContact ? '3px' : '2px'
                                                    }}
                                                />
                                                {isSelected && (
                                                    <div className="absolute inset-0 rounded-full animate-ping opacity-75" style={{ backgroundColor: color.primary }} />
                                                )}
                                                <Target
                                                    className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-white"
                                                    style={{ width: isSelected ? '20px' : '16px', height: isSelected ? '20px' : '16px' }}
                                                />
                                                <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                                                    <span className="text-xs font-semibold px-2 py-1 rounded" style={{ backgroundColor: color.primary, color: '#fff' }}>
                                                        {device.name.replace('WORK-', '')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Dimension labels */}
                                <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 text-xs text-slate-500 font-mono">
                                    {ROOM_WIDTH.toFixed(2)}m
                                </div>
                                <div
                                    className="absolute left-0 top-1/2 transform -translate-y-1/2 -rotate-90 text-xs text-slate-500 font-mono"
                                    style={{ transformOrigin: 'center', marginLeft: '-30px' }}
                                >
                                    {ROOM_LENGTH.toFixed(2)}m
                                </div>
                            </div>
                        </div>

                        {/* Device List Panel */}
                        <div className="space-y-6">
                            {/* Device List */}
                            <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                    <Users className="w-5 h-5 text-cyan-400" />
                                    Tracked Devices ({deviceList.length})
                                </h3>
                                {deviceList.length > 0 ? (
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        {deviceList.map((device) => {
                                            const color = getDeviceColor(device.id);
                                            const isSelected = selectedDevice === device.id;
                                            const inContact = activeContacts.some(c =>
                                                c.device1_id === device.id || c.device2_id === device.id
                                            );

                                            return (
                                                <div
                                                    key={device.id}
                                                    onClick={() => setSelectedDevice(device.id)}
                                                    className={`p-3 rounded-lg cursor-pointer transition-all ${isSelected
                                                            ? 'border-2'
                                                            : 'bg-slate-900/50 hover:bg-slate-900/70'
                                                        }`}
                                                    style={isSelected ? { borderColor: color.primary, backgroundColor: `${color.primary}15` } : {}}
                                                >
                                                    <div className="flex items-center justify-between mb-1">
                                                        <div className="flex items-center gap-2">
                                                            <div
                                                                className="w-3 h-3 rounded-full"
                                                                style={{ backgroundColor: color.primary }}
                                                            />
                                                            <span className="text-slate-200 font-medium text-sm">{device.name}</span>
                                                            {inContact && (
                                                                <AlertCircle className="w-3 h-3 text-amber-400" />
                                                            )}
                                                        </div>
                                                        <span className="text-xs text-slate-500">{device.timestamp}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-slate-400">{device.bestCell?.grid_id}</span>
                                                        <span className="text-green-400 font-semibold">{device.confidence?.toFixed(1)}%</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="text-center py-8">
                                        <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3 animate-pulse" />
                                        <p className="text-slate-500 text-sm">Waiting for devices...</p>
                                    </div>
                                )}
                            </div>

                            {/* Active Device Info */}
                            {activeDevice && (
                                <>
                                    <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                            <Target className="w-5 h-5 text-cyan-400" />
                                            {activeDevice.name}
                                        </h3>
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between">
                                                <span className="text-slate-400">X:</span>
                                                <span className="text-2xl font-mono font-bold text-cyan-400">
                                                    {activeDevice.x.toFixed(2)}m
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-slate-400">Y:</span>
                                                <span className="text-2xl font-mono font-bold text-cyan-400">
                                                    {activeDevice.y.toFixed(2)}m
                                                </span>
                                            </div>
                                            <div className="border-t border-slate-700 pt-3 mt-3">
                                                <div className="text-xs text-slate-500 mb-1">Best Grid Cell</div>
                                                <div className="text-lg font-mono font-bold text-amber-400">
                                                    {activeDevice.bestCell?.grid_id}
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-slate-400 text-sm">Confidence:</span>
                                                <span className="text-xl font-mono font-bold text-green-400">
                                                    {activeDevice.confidence?.toFixed(1)}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Distances */}
                                    <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                                        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                            <Radio className="w-5 h-5 text-amber-400" />
                                            Anchor Distances
                                        </h3>
                                        <div className="space-y-3">
                                            {Object.entries(anchors).map(([id, anchor]) => {
                                                const dist = activeDevice.distances[id];
                                                return (
                                                    <div key={id} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-3 h-3 bg-amber-500 rounded-full" />
                                                            <span className="text-slate-300 font-medium">{anchor.label}</span>
                                                        </div>
                                                        <span className="text-lg font-mono font-semibold text-amber-400">
                                                            {dist ? `${dist.toFixed(2)}m` : '--'}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* Contact Tracing Tab */}
                {activeTab === 'contacts' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Contact History Timeline */}
                        <div className="lg:col-span-2 bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-cyan-400" />
                                    Contact History
                                </h2>
                                <span className="text-sm text-slate-400">{contactHistory.length} events</span>
                            </div>

                            {contactHistory.length > 0 ? (
                                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                                    {contactHistory.map((event, idx) => {
                                        const color1 = getDeviceColor(event.device1_id);
                                        const color2 = getDeviceColor(event.device2_id);

                                        return (
                                            <div key={idx} className="bg-slate-900/50 rounded-lg p-4 border border-slate-700 hover:border-slate-600 transition-colors">
                                                <div className="flex items-start justify-between mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color1.primary }} />
                                                            <span className="text-slate-200 font-medium">{event.device1_name}</span>
                                                        </div>
                                                        <Link2 className="w-4 h-4 text-amber-400" />
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color2.primary }} />
                                                            <span className="text-slate-200 font-medium">{event.device2_name}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-3 gap-4 text-sm">
                                                    <div>
                                                        <span className="text-slate-500">Duration:</span>
                                                        <span className="text-slate-300 ml-2 font-mono">{event.duration_seconds.toFixed(0)}s</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-slate-500">Min Distance:</span>
                                                        <span className="text-slate-300 ml-2 font-mono">{event.min_distance.toFixed(2)}m</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-slate-500">Time:</span>
                                                        <span className="text-slate-300 ml-2 font-mono text-xs">{event.start_time}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-12">
                                    <Link2 className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                                    <p className="text-slate-500">No contact events recorded yet</p>
                                    <p className="text-slate-600 text-sm mt-2">When devices come within 2m, contacts will appear here</p>
                                </div>
                            )}
                        </div>

                        {/* Active Contacts Panel */}
                        <div className="space-y-6">
                            <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                    <AlertCircle className="w-5 h-5 text-amber-400" />
                                    Active Contacts ({activeContacts.length})
                                </h3>
                                {activeContacts.length > 0 ? (
                                    <div className="space-y-3">
                                        {activeContacts.map((contact, idx) => {
                                            const color1 = getDeviceColor(contact.device1_id);
                                            const color2 = getDeviceColor(contact.device2_id);
                                            const duration = ((Date.now() - contact.start_time) / 1000).toFixed(0);

                                            return (
                                                <div key={idx} className="bg-amber-900/20 border border-amber-600/50 rounded-lg p-4">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                                                        <span className="text-amber-300 font-semibold text-sm">LIVE</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color1.primary }} />
                                                            <span className="text-slate-200 text-sm">{contact.device1_name.replace('WORK-', '')}</span>
                                                        </div>
                                                        <Link2 className="w-3 h-3 text-amber-400" />
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color2.primary }} />
                                                            <span className="text-slate-200 text-sm">{contact.device2_name.replace('WORK-', '')}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-slate-400">Duration: {duration}s</span>
                                                        <span className="text-slate-400">Min: {contact.min_distance.toFixed(2)}m</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="text-center py-8">
                                        <Link2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                                        <p className="text-slate-500 text-sm">No active contacts</p>
                                    </div>
                                )}
                            </div>

                            {/* Contact Tracing Info */}
                            <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700">
                                <h3 className="text-lg font-semibold text-white mb-4">Configuration</h3>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">Proximity Threshold:</span>
                                        <span className="text-slate-200 font-mono">2.0m</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">Min Duration:</span>
                                        <span className="text-slate-200 font-mono">10s</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">Total Events:</span>
                                        <span className="text-slate-200 font-mono">{contactHistory.length}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BLEGridVisualization;
