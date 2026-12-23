<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('private_chat_presences') && ! Schema::hasColumn('private_chat_presences', 'chat_open_until')) {
            Schema::table('private_chat_presences', function (Blueprint $table) {
                $table->timestamp('chat_open_until')->nullable()->after('typing_mode');
            });
        }

        if (! Schema::hasTable('private_chat_calls')) {
            Schema::create('private_chat_calls', function (Blueprint $table) {
                $table->id();
                $table->string('call_uuid', 64)->unique();
                $table->string('caller_role', 16)->index();
                $table->string('caller_name', 80);
                $table->string('callee_role', 16)->index();
                $table->string('call_type', 16)->default('audio'); // audio | video
                $table->string('status', 20)->default('ringing')->index(); // ringing | accepted | rejected | missed | ended
                $table->string('session_token', 64)->index();
                $table->timestamp('answered_at')->nullable();
                $table->timestamp('ended_at')->nullable();
                $table->unsignedInteger('duration_seconds')->default(0);
                $table->string('end_reason', 32)->nullable();
                $table->timestamps();

                $table->index(['status', 'created_at'], 'pcc_status_created_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('private_chat_calls');

        if (Schema::hasTable('private_chat_presences') && Schema::hasColumn('private_chat_presences', 'chat_open_until')) {
            Schema::table('private_chat_presences', function (Blueprint $table) {
                $table->dropColumn('chat_open_until');
            });
        }
    }
};
