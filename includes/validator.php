<?php
/** Small server-side validator. Collects per-field errors; call ->fail() to emit a 422 JSON response. */

final class Validator
{
    private array $data;
    private array $errors = [];
    private array $clean = [];

    public function __construct(array $data)
    {
        $this->data = $data;
    }

    private function raw(string $f)
    {
        $v = $this->data[$f] ?? null;
        return is_string($v) ? trim($v) : $v;
    }

    private function err(string $f, string $msg): self
    {
        $this->errors[$f] ??= $msg;
        return $this;
    }

    public function string(string $f, string $label, int $min = 1, int $max = 120, bool $required = true): self
    {
        $v = $this->raw($f);
        if ($v === null || $v === '') {
            if ($required) {
                return $this->err($f, "$label is required.");
            }
            $this->clean[$f] = null;
            return $this;
        }
        if (!is_string($v) && !is_numeric($v)) {
            return $this->err($f, "$label is invalid.");
        }
        $v = (string)$v;
        $len = mb_strlen($v);
        if ($len < $min) {
            return $this->err($f, "$label must be at least $min characters.");
        }
        if ($len > $max) {
            return $this->err($f, "$label must be at most $max characters.");
        }
        $this->clean[$f] = $v;
        return $this;
    }

    public function amount(string $f, string $label, float $min = 0.01, float $max = 100000000, bool $required = true): self
    {
        $v = $this->raw($f);
        if ($v === null || $v === '') {
            if ($required) {
                return $this->err($f, "$label is required.");
            }
            $this->clean[$f] = 0.0;
            return $this;
        }
        if (!is_numeric($v)) {
            return $this->err($f, "$label must be a number.");
        }
        $n = round((float)$v, 2);
        if ($n < $min) {
            return $this->err($f, $min > 0 ? "$label must be greater than 0." : "$label cannot be negative.");
        }
        if ($n > $max) {
            return $this->err($f, "$label is too large.");
        }
        $this->clean[$f] = $n;
        return $this;
    }

    public function date(string $f, string $label, bool $required = true): self
    {
        $v = $this->raw($f);
        if ($v === null || $v === '') {
            if ($required) {
                return $this->err($f, "$label is required.");
            }
            $this->clean[$f] = null;
            return $this;
        }
        $d = is_string($v) ? DateTime::createFromFormat('!Y-m-d', $v) : false;
        if (!$d || $d->format('Y-m-d') !== $v) {
            return $this->err($f, "$label must be a valid date.");
        }
        $year = (int)$d->format('Y');
        if ($year < 2000 || $year > 2100) {
            return $this->err($f, "$label is out of range.");
        }
        $this->clean[$f] = $v;
        return $this;
    }

    public function in(string $f, string $label, array $allowed, bool $required = true): self
    {
        $v = $this->raw($f);
        if ($v === null || $v === '') {
            if ($required) {
                return $this->err($f, "$label is required.");
            }
            $this->clean[$f] = null;
            return $this;
        }
        if (!in_array($v, $allowed, true)) {
            return $this->err($f, "Please choose a valid $label.");
        }
        $this->clean[$f] = $v;
        return $this;
    }

    public function email(string $f): self
    {
        $v = $this->raw($f);
        if (!is_string($v) || $v === '') {
            return $this->err($f, 'Email is required.');
        }
        if (!filter_var($v, FILTER_VALIDATE_EMAIL) || mb_strlen($v) > 160) {
            return $this->err($f, 'Please enter a valid email address.');
        }
        $this->clean[$f] = mb_strtolower($v);
        return $this;
    }

    public function custom(string $f, bool $ok, string $msg): self
    {
        if (!$ok) {
            $this->err($f, $msg);
        }
        return $this;
    }

    public function errors(): array
    {
        return $this->errors;
    }

    public function get(string $f)
    {
        return $this->clean[$f] ?? null;
    }

    public function valid(): array
    {
        if ($this->errors) {
            json_error('Please fix the highlighted fields.', 422, $this->errors);
        }
        return $this->clean;
    }
}
