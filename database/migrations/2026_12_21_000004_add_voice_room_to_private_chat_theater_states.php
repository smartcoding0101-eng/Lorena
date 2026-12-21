<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('private_chat_theater_states')) {
            return;
        }

        Schema::table('private_chat_theater_states', function (Blueprint $table) {
            if (! Schema::hasColumn('private_chat_theater_states', 'voice_status')) {
                $table->string('voice_status', 20)->default('idle')->after('version');
                $table->string('voice_host_role', 16)->nullable()->after('voice_status');
                $table->string('voice_session_token', 64)->nullable()->after('voice_host_role');
                $table->boolean('voice_admin_joined')->default(false)->after('voice_session_token');
                $table->boolean('voice_guest_joined')->default(false)->after('voice_admin_joined');
                $table->boolean('voice_admin_muted')->default(false)->after('voice_guest_joined');
                $table->boolean('voice_guest_muted')->default(false)->after('voice_admin_muted');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('private_chat_theater_states')) {
            return;
        }

        Schema::table('private_chat_theater_states', function (Blueprint $table) {
            foreach ([
                'voice_status',
                'voice_host_role',
                'voice_session_token',
                'voice_admin_joined',
                'voice_guest_joined',
                'voice_admin_muted',
                'voice_guest_muted',
            ] as $col) {
                if (Schema::hasColumn('private_chat_theater_states', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
