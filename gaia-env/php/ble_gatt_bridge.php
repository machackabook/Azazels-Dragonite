<?php
/**
 * Gaia-Env Low-Energy BLE GATT Server & Localhost File Search Params Bridge
 * Serves safe, sandboxed gaia-env files and BLE GATT characteristic queries via HTTP GET params.
 *
 * Usage:
 *   php -S 127.0.0.1:8088 gaia-env/php/ble_gatt_bridge.php
 *   GET /?file=Azazel/profile.json&q=tumbler&gatt_uuid=0xAA01
 */

header('Content-Type: application/json; charset=utf-8');

$gaiaRoot = realpath(__DIR__ . '/..');
if ($gaiaRoot === false) {
    http_response_code(500);
    echo json_encode(['error' => 'gaia-env root unavailable']);
    exit;
}

$requestedFile = isset($_GET['file']) ? (string)$_GET['file'] : '';
$searchQuery   = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
$gattUuid      = isset($_GET['gatt_uuid']) ? strtoupper(trim((string)$_GET['gatt_uuid'])) : '';
$action        = isset($_GET['action']) ? trim((string)$_GET['action']) : 'inspect';

// Allowed BLE GATT Services & Characteristics
$gattRegistry = [
    '0X1800' => [
        'service' => 'Generic Access',
        'uuid' => '00001800-0000-1000-8000-00805f9b34fb',
        'properties' => ['READ'],
        'value' => 'DragoniOS-Azazel-BLE'
    ],
    '0X180A' => [
        'service' => 'Device Information',
        'uuid' => '0000180a-0000-1000-8000-00805f9b34fb',
        'properties' => ['READ'],
        'value' => 'Nexus-Defense-v4.2-ZeroTrust'
    ],
    '0XAA01' => [
        'service' => 'Azazel Telemetry GATT',
        'uuid' => '0000aa01-0000-1000-8000-00805f9b34fb',
        'properties' => ['READ', 'NOTIFY'],
        'value' => 'AIRGAP=ENFORCING;ZERO_TRUST=1;TUMBLER=ACTIVE'
    ],
    '0XAA02' => [
        'service' => 'Sovereign Seal Tumbler Control Point',
        'uuid' => '0000aa02-0000-1000-8000-00805f9b34fb',
        'properties' => ['READ', 'WRITE', 'INDICATE'],
        'value' => 'HANDSHAKE_READY'
    ]
];

$response = [
    'bridge' => 'php-ble-gatt-localhost',
    'timestamp' => gmdate('c'),
    'queryParams' => [
        'file' => $requestedFile,
        'q' => $searchQuery,
        'gatt_uuid' => $gattUuid,
        'action' => $action
    ],
    'fileResult' => null,
    'searchMatches' => [],
    'gattCharacteristic' => null
];

// 1. Confined File Lookup (prevents directory traversal)
if ($requestedFile !== '') {
    $cleanRel = ltrim(str_replace(["\0", '\\'], ['', '/'], $requestedFile), '/');
    $candidate = realpath($gaiaRoot . DIRECTORY_SEPARATOR . $cleanRel);
    if ($candidate !== false && strpos($candidate, $gaiaRoot . DIRECTORY_SEPARATOR) === 0 && is_file($candidate)) {
        $content = file_get_contents($candidate);
        $response['fileResult'] = [
            'path' => $cleanRel,
            'bytes' => strlen($content),
            'sha256' => hash('sha256', $content),
            'preview' => substr($content, 0, 2048)
        ];
    } else {
        http_response_code(404);
        $response['error'] = 'File not found or outside gaia-env confinement boundary.';
        echo json_encode($response, JSON_PRETTY_PRINT);
        exit;
    }
}

// 2. Keyword Search across gaia-env
if ($searchQuery !== '') {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($gaiaRoot));
    foreach ($it as $fileInfo) {
        if (!$fileInfo->isFile()) continue;
        $fullPath = $fileInfo->getRealPath();
        if ($fullPath === false || strpos($fullPath, $gaiaRoot . DIRECTORY_SEPARATOR) !== 0) continue;
        $relPath = str_replace($gaiaRoot . DIRECTORY_SEPARATOR, '', $fullPath);
        $text = @file_get_contents($fullPath);
        if ($text !== false && stripos($text, $searchQuery) !== false) {
            $response['searchMatches'][] = [
                'file' => str_replace('\\', '/', $relPath),
                'bytes' => strlen($text)
            ];
        }
    }
}

// 3. BLE GATT Characteristic Query
if ($gattUuid !== '') {
    $response['gattCharacteristic'] = $gattRegistry[$gattUuid] ?? [
        'error' => 'Characteristic UUID not registered in Azazel GATT table',
        'availableUuids' => array_keys($gattRegistry)
    ];
} else {
    $response['gattServices'] = array_values($gattRegistry);
}

echo json_encode($response, JSON_PRETTY_PRINT);
