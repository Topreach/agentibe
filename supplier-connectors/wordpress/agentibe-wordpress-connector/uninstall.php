<?php
if (!defined('WP_UNINSTALL_PLUGIN')) { exit; }
// Only connector settings are removed; never products, pages or transaction history.
delete_option('agentibe_read_only_settings');
