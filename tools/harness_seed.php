<?php
// Seeds a throwaway WEB-channel session for the visual harness (uid 990099 only).
foreach (file('/var/www/html/.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $l) {
    if ($l[0] === '#' || strpos($l, '=') === false) continue;
    list($k, $v) = explode('=', $l, 2);
    putenv(trim($k) . '=' . trim($v));
}
require '/var/www/html/vendor/autoload.php';
use Firebase\JWT\JWT;

$url = rtrim(getenv('UPSTASH_REDIS_REST_URL'), '/');
$tok = getenv('UPSTASH_REDIS_REST_TOKEN');
function rest(array $cmd) { global $url, $tok;
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($cmd),
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $tok, 'Content-Type: application/json']]);
    $r = json_decode(curl_exec($ch), true); curl_close($ch);
    return $r ?? [];
}

$key  = 'visual-harness-990099';
$tken = bin2hex(random_bytes(16));
$payload = json_encode([
    'User' => ['UserUID' => '990099', 'FirstName' => 'Kumar', 'LastName' => '', 'UserName' => 'kumar_t',
               'RoleUID' => 1, 'RoleName' => 'Admin', 'OrgToken' => 'a7x9k2m4q8pl',
               'SessionToken' => $tken, 'SessionChannel' => 'APP'],
    'Org'  => ['OrgUID' => '1', 'BranchUID' => 1, 'BranchName' => 'Main', 'OrgToken' => 'a7x9k2m4q8pl',
               'OrgName' => 'Rishi Enterprises', 'OrgCISO2' => 'IN'],
    'GenSettings' => ['CurrenySymbol' => '₹', 'RowLimit' => 25, 'ListDateFormat' => 'd M Y', 'ShowStats' => 1],
    'Subscription' => ['PlanName' => 'Standard', 'Status' => 'Active', 'EndDate' => '2027-03-31 00:00:00',
                       'GracePeriodDays' => 7, 'IsExpired' => false],
    'AllowedControllers' => ['dashboard', 'inventory', 'products'],
]);
rest(['SET', $key, $payload, 'EX', '1200']);
rest(['SET', 'S-UserActiveSession_990099-APP', $tken, 'EX', '1200']);

$now = time();
$jwt = JWT::encode(['key' => $key, 'iss' => 'http://localhost:8080', 'iat' => $now, 'nbf' => $now, 'exp' => $now + 1100, 'subEnd' => 0], getenv('JWT_KEY'), 'HS256');
echo "TOKEN={$jwt}\n";

