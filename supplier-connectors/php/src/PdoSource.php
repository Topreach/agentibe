<?php
namespace Agentibe\Connect;
use PDO;
final class PdoSource {
    private array $map; private array $columns; private string $table;
    public function __construct(private PDO $pdo, private array $source, private array $connection) {
        $this->table = self::identifier($source['table'] ?? '');
        if (preg_match('/(^|_)(users?|customers?|orders?|payments?|sessions?|passwords?|tokens?|secrets?|invoices?|payroll|salaries|logs?|jobs?|migrations)(_|$)/i', $this->table)) { throw new ConnectorError(503, 'Sensitive tables are not catalogue sources'); }
        $this->columns = self::columns($pdo, $this->table); $this->map = $source['fields'] ?? [];
        foreach (['id', 'title', 'url'] as $name) { if (empty($this->map[$name])) { throw new ConnectorError(503, 'Catalogue mapping is incomplete'); } }
        foreach ($this->map as $field => $column) { if (!in_array($field, ['id', 'title', 'url', 'type', 'description', 'price', 'currency', 'pricing_model', 'price_unit', 'stock', 'sku', 'variant_id', 'image_url', 'video_url', 'service_mode', 'specifications'], true) || !in_array(self::identifier($column), $this->columns, true) || preg_match('/password|secret|token|email|address|phone/i', $column)) { throw new ConnectorError(503, 'Invalid public column mapping'); } }
        if (!isset($source['publication']['column']) || !array_key_exists('value', $source['publication']) || !is_scalar($source['publication']['value'])) { throw new ConnectorError(503, 'An explicit public-record filter is required'); }
        $this->checkColumn($source['publication']['column']);
        foreach (['tenant_id', 'company_id', 'merchant_id', 'account_id'] as $scope) { if (in_array($scope, $this->columns, true) && !array_key_exists($scope, $source['fixed_filters'] ?? [])) { throw new ConnectorError(503, 'An explicit company/tenant filter is required'); } }
        foreach ($source['fixed_filters'] ?? [] as $column => $value) { $this->checkColumn($column); if (!is_scalar($value) && $value !== null) { throw new ConnectorError(503, 'Invalid fixed catalogue filter'); } }
        if (!isset($this->map['type']) && !in_array($source['offering_type'] ?? '', ['product', 'service'], true)) { throw new ConnectorError(503, 'Choose the source offering type'); }
    }
    public static function identifier(string $name): string { if (!preg_match('/^[A-Za-z_][A-Za-z0-9_]{0,62}$/D', $name)) { throw new ConnectorError(503, 'Invalid catalogue identifier'); } return $name; }
    private function quote(string $name): string { self::identifier($name); $mark = $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? '`' : '"'; return $mark . $name . $mark; }
    public static function columns(PDO $pdo, string $table): array {
        self::identifier($table); $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') { return array_column($pdo->query('PRAGMA table_info("' . $table . '")')->fetchAll(PDO::FETCH_ASSOC), 'name'); }
        if ($driver === 'mysql') { return array_column($pdo->query('SHOW COLUMNS FROM `' . $table . '`')->fetchAll(PDO::FETCH_ASSOC), 'Field'); }
        if ($driver === 'pgsql') { $q = $pdo->prepare('SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ? ORDER BY ordinal_position'); $q->execute([$table]); return $q->fetchAll(PDO::FETCH_COLUMN); }
        throw new ConnectorError(503, 'Database driver not supported');
    }
    private function checkColumn(string $name): void { if (!in_array(self::identifier($name), $this->columns, true)) { throw new ConnectorError(503, 'Catalogue column not found'); } }
    private function query(array $input, bool $lookup = false): array {
        if (!$lookup && !isset($this->map['type']) && ($this->source['offering_type'] !== $input['offering_type'])) { return []; }
        $select = []; foreach ($this->map as $field => $column) { $expression = $this->quote($column); if ($field === 'price') { $expression = 'CAST(' . $expression . ($this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' AS CHAR)' : ' AS TEXT)'); } $select[] = $expression . ' AS ' . $this->quote($field); }
        $where = [$this->quote($this->source['publication']['column']) . ' = :published']; $params = [':published' => $this->source['publication']['value']];
        foreach ($this->source['fixed_filters'] ?? [] as $column => $value) { $name = ':f' . count($params); $where[] = $this->quote($column) . ($value === null ? ' IS NULL' : ' = ' . $name); if ($value !== null) { $params[$name] = $value; } }
        if (in_array('deleted_at', $this->columns, true)) { $where[] = $this->quote('deleted_at') . ' IS NULL'; }
        if ($lookup) { $where[] = $this->quote($this->map['id']) . ' = :offer'; $params[':offer'] = $input['offer_id']; if (!empty($input['variant_id'])) { if (empty($this->map['variant_id'])) { throw new ConnectorError(409, 'Variant lookup is not mapped'); } $where[] = $this->quote($this->map['variant_id']) . ' = :variant'; $params[':variant'] = $input['variant_id']; } $limit = 2; }
        else { $escaped = strtr($input['query'], ['!' => '!!', '%' => '!%', '_' => '!_']); $where[] = $this->quote($this->map['title']) . " LIKE :query ESCAPE '!'"; $params[':query'] = '%' . $escaped . '%'; if (isset($this->map['type'])) { $where[] = $this->quote($this->map['type']) . ' = :type'; $params[':type'] = $input['offering_type']; } $limit = ($input['page']['limit'] ?? 10) + 1; }
        $sql = 'SELECT ' . implode(', ', $select) . ' FROM ' . $this->quote($this->table) . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY ' . $this->quote($this->map['id']) . ' LIMIT ' . $limit;
        $statement = $this->pdo->prepare($sql); foreach ($params as $name => $value) { $statement->bindValue($name, $value, is_bool($value) ? PDO::PARAM_BOOL : (is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR)); } $statement->execute();
        $offers = []; $seen = []; foreach ($statement->fetchAll(PDO::FETCH_ASSOC) as $row) { $row['type'] ??= $this->source['offering_type'] ?? null; $row['currency'] ??= $this->source['currency'] ?? null; $row['media_approved'] = $this->source['media_approved'] ?? false; if (isset($row['specifications'])) { $row['specifications'] = json_decode($row['specifications'], true, 16, JSON_THROW_ON_ERROR); } $offer = Wire::offer($row, $this->connection); if (isset($seen[$offer['offer_id']])) { throw new ConnectorError(503, 'Offer identity is ambiguous'); } $seen[$offer['offer_id']] = true; $offers[] = $offer; }
        return $offers;
    }
    public function search(array $input): array { $all = $this->query($input); $limit = $input['page']['limit'] ?? 10; $unsupported = array_values(array_unique(array_map(static fn($c) => $c['name'], $input['constraints'] ?? []))); $offers = array_slice($all, 0, $limit); foreach ($offers as &$offer) { $offer['unsupported_filters'] = $unsupported; } unset($offer); return ['contract_version' => '2.0-draft', 'offers' => $offers, 'unsupported_filters' => $unsupported, 'coverage' => ['has_more' => count($all) > $limit, 'exhaustive' => false]]; }
    public function lookup(array $input): array { $all = $this->query($input, true); if (!$all) { throw new ConnectorError(404, 'Public offering not found'); } if (count($all) !== 1) { throw new ConnectorError(503, 'Offer identity is ambiguous'); } return $all[0]; }
    public function knowledge(): array { return Wire::knowledge($this->source, $this->connection); }
    public function policies(): array { return Wire::policies($this->source, $this->connection); }
}
