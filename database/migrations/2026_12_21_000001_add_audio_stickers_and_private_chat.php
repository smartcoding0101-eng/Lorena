<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('garden_statuses', function (Blueprint $table) {
            if (! Schema::hasColumn('garden_statuses', 'audio_duration')) {
                $table->unsignedSmallInteger('audio_duration')->nullable()->after('media_type');
            }
            if (! Schema::hasColumn('garden_statuses', 'sticker_overlays')) {
                $table->json('sticker_overlays')->nullable()->after('image_path');
            }
        });

        Schema::table('garden_status_comments', function (Blueprint $table) {
            $table->string('body', 500)->nullable()->change();
        });

        Schema::table('garden_status_comments', function (Blueprint $table) {
            if (! Schema::hasColumn('garden_status_comments', 'comment_type')) {
                $table->string('comment_type', 20)->default('text')->after('author_name');
            }
            if (! Schema::hasColumn('garden_status_comments', 'audio_path')) {
                $table->string('audio_path', 255)->nullable()->after('body');
            }
            if (! Schema::hasColumn('garden_status_comments', 'audio_duration')) {
                $table->unsignedSmallInteger('audio_duration')->nullable()->after('audio_path');
            }
            if (! Schema::hasColumn('garden_status_comments', 'sticker_url')) {
                $table->string('sticker_url', 500)->nullable()->after('audio_duration');
            }
        });

        if (! Schema::hasTable('private_chat_messages')) {
            Schema::create('private_chat_messages', function (Blueprint $table) {
                $table->id();
                $table->string('sender_role', 16)->index();
                $table->string('sender_name', 80);
                $table->string('message_type', 20)->default('text');
                $table->text('body')->nullable();
                $table->string('media_path', 255)->nullable();
                $table->string('media_mime', 100)->nullable();
                $table->unsignedSmallInteger('media_duration')->nullable();
                $table->string('sticker_url', 500)->nullable();
                $table->foreignId('reply_to_id')
                    ->nullable()
                    ->constrained('private_chat_messages')
                    ->nullOnDelete();
                $table->boolean('is_forwarded')->default(false);
                $table->json('reactions')->nullable();
                $table->timestamp('edited_at')->nullable();
                $table->timestamp('read_at')->nullable();
                $table->timestamp('deleted_for_everyone_at')->nullable();
                $table->timestamps();

                $table->index(['created_at', 'id'], 'pcm_created_id_idx');
            });
        }

        if (! Schema::hasTable('private_chat_presences')) {
            Schema::create('private_chat_presences', function (Blueprint $table) {
                $table->string('role', 16)->primary();
                $table->string('display_name', 80);
                $table->timestamp('last_seen_at')->nullable();
                $table->timestamp('typing_until')->nullable();
                $table->string('typing_mode', 20)->default('text');
                $table->timestamps();
            });

            DB::table('private_chat_presences')->insert([
                [
                    'role' => 'admin',
                    'display_name' => 'Administrador',
                    'last_seen_at' => null,
                    'typing_until' => null,
                    'typing_mode' => 'text',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'role' => 'guest',
                    'display_name' => 'Carla Lorena',
                    'last_seen_at' => null,
                    'typing_until' => null,
                    'typing_mode' => 'text',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }

        if (Schema::hasTable('garden_settings')) {
            $existingHash = DB::table('garden_settings')->where('key', 'private_chat_pairing_password_hash')->exists();
            if (! $existingHash) {
                DB::table('garden_settings')->insert([
                    [
                        'key' => 'private_chat_pairing_password_hash',
                        'value' => Hash::make('Admin12345'),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ],
                    [
                        'key' => 'private_chat_password_version',
                        'value' => '1',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ],
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('private_chat_presences');
        Schema::dropIfExists('private_chat_messages');

        if (Schema::hasTable('garden_settings')) {
            DB::table('garden_settings')
                ->whereIn('key', ['private_chat_pairing_password_hash', 'private_chat_password_version'])
                ->delete();
        }

        Schema::table('garden_status_comments', function (Blueprint $table) {
            foreach (['comment_type', 'audio_path', 'audio_duration', 'sticker_url'] as $col) {
                if (Schema::hasColumn('garden_status_comments', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('garden_statuses', function (Blueprint $table) {
            foreach (['audio_duration', 'sticker_overlays'] as $col) {
                if (Schema::hasColumn('garden_statuses', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
