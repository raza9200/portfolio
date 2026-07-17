<?php
// Contact form backend — plain PHP, no framework.
// Receives JSON or form-encoded POST from contact.html and sends an email.

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// --- Configuration ---------------------------------------------------------
// TODO: replace with your real receiving address and send-from address.
$toEmail      = 'tayyabrazax1@gmail.com';
$fromEmail    = 'no-reply@' . ($_SERVER['SERVER_NAME'] ?? 'localhost');
$siteName     = 'Muhammad Tayyab Raza Portfolio';

// --- Helpers ---------------------------------------------------------------
function respond(int $code, string $message, bool $ok = false): void {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $message]);
    exit;
}

function clean(string $value): string {
    return htmlspecialchars(trim(strip_tags($value)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

// Only accept POST.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, 'Method not allowed.', false);
}

// --- Parse input (JSON or form-encoded) ------------------------------------
$input = [];
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if (stripos($contentType, 'application/json') !== false) {
    $raw = file_get_contents('php://input');
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
} else {
    $input = $_POST;
}

// --- Honeypot (anti-spam): real users never fill this field ---------------
if (!empty($input['company'])) {
    // Pretend success to the bot, but send nothing.
    respond(200, 'Thanks — your message is on its way.', true);
}

// --- Validation ------------------------------------------------------------
$name    = trim((string)($input['name'] ?? ''));
$email   = trim((string)($input['email'] ?? ''));
$subject = trim((string)($input['subject'] ?? ''));
$message = trim((string)($input['message'] ?? ''));

if ($name === '' || $email === '' || $message === '') {
    respond(400, 'Please fill in name, email, and message.', false);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(400, 'Please provide a valid email address.', false);
}

if (mb_strlen($message) > 5000) {
    respond(400, 'Message is too long (max 5000 characters).', false);
}

// --- Build and send email --------------------------------------------------
$subjectLine = ($subject !== '') ? $subject : 'New message from your portfolio';
$emailSafe   = clean($email);
$nameSafe    = clean($name);

$body  = "You have a new message from your portfolio contact form.\n\n";
$body .= "Name:    " . clean($name) . "\n";
$body .= "Email:   " . $emailSafe . "\n";
$body .= "Subject: " . clean($subject) . "\n";
$body .= "----------------------------------------\n";
$body .= clean($message) . "\n";

$headers  = "From: $siteName <$fromEmail>\r\n";
$headers .= "Reply-To: $nameSafe <$emailSafe>\r\n";
$headers .= "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
$headers .= "X-Mailer: PHP/" . phpversion();

// Wordwrap keeps long lines RFC-compliant.
$body = wordwrap($body, 70, "\r\n");

$sent = false;
if (function_exists('mail')) {
    $sent = mail($toEmail, $subjectLine, $body, $headers);
}

if ($sent) {
    respond(200, 'Thanks — your message is on its way.', true);
} else {
    // Could not send (e.g. mail() not configured on this host).
    respond(500, 'Sorry, the message could not be sent right now. Please email me directly.', false);
}
