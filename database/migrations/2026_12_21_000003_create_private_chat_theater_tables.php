<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('private_chat_theater_states')) {
            Schema::create('private_chat_theater_states', function (Blueprint $table) {
                $table->unsignedTinyInteger('id')->primary();
                $table->string('mode', 24)->default('idle'); // idle | watch_party | screen_share
                $table->string('host_role', 16)->nullable(); // admin | guest
                $table->string('media_kind', 24)->nullable(); // youtube | video_url | stream
                $table->string('media_url', 1000)->nullable();
                $table->string('media_title', 200)->nullable();
                $table->string('rtc_session_token', 64)->nullable();
                $table->boolean('is_playing')->default(false);
                $table->double('playback_position')->default(0);
                $table->double('playback_rate')->default(1.0);
                $table->timestamp('state_updated_at')->nullable();
                $table->unsignedInteger('version')->default(1);
                $table->timestamps();
            });

            DB::table('private_chat_theater_states')->insert([
                'id' => 1,
                'mode' => 'idle',
                'is_playing' => false,
                'playback_position' => 0,
                'playback_rate' => 1.0,
                'version' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        if (! Schema::hasTable('private_chat_rtc_signals')) {
            Schema::create('private_chat_rtc_signals', function (Blueprint $table) {
                $table->id();
                $table->string('session_token', 64)->index();
                $table->string('sender_role', 16)->index();
                $table->string('signal_type', 24); // offer | answer | ice | hangup
                $table->text('payload')->nullable();
                $table->timestamps();

                $table->index(['session_token', 'id'], 'pcrs_token_id_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('private_chat_rtc_signals');
        Schema::dropIfExists('private_chat_theater_states');
    }
};
