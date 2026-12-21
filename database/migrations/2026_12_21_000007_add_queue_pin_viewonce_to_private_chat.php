<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('private_chat_theater_states') && ! Schema::hasColumn('private_chat_theater_states', 'queue_json')) {
            Schema::table('private_chat_theater_states', function (Blueprint $table) {
                $table->json('queue_json')->nullable()->after('version');
            });
        }

        if (Schema::hasTable('private_chat_messages')) {
            Schema::table('private_chat_messages', function (Blueprint $table) {
                if (! Schema::hasColumn('private_chat_messages', 'is_pinned')) {
                    $table->boolean('is_pinned')->default(false)->after('is_forwarded');
                }
                if (! Schema::hasColumn('private_chat_messages', 'view_once')) {
                    $table->boolean('view_once')->default(false)->after('is_pinned');
                }
                if (! Schema::hasColumn('private_chat_messages', 'viewed_by_recipient_at')) {
                    $table->timestamp('viewed_by_recipient_at')->nullable()->after('view_once');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('private_chat_theater_states') && Schema::hasColumn('private_chat_theater_states', 'queue_json')) {
            Schema::table('private_chat_theater_states', function (Blueprint $table) {
                $table->dropColumn('queue_json');
            });
        }

        if (Schema::hasTable('private_chat_messages')) {
            Schema::table('private_chat_messages', function (Blueprint $table) {
                foreach (['viewed_by_recipient_at', 'view_once', 'is_pinned'] as $col) {
                    if (Schema::hasColumn('private_chat_messages', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
